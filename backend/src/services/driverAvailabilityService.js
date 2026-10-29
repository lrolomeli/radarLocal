import {
  computeDriverFee,
  driverCoversOrder,
  driverRouteDistances,
} from "../../helpers/driverPricing.js";
import { ConflictError, ForbiddenError } from "../errors/AppError.js";
import driverRepo from "../repositories/driverRepository.js";
import settingsRepo from "../repositories/settingsRepository.js";

const ACTIVE_ORDER_STATUSES = ["accepted", "at_store", "on_the_way", "arrived"];

const toNum = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
};

const isBlocked = (driver) =>
  Boolean(driver?.blocked_until && new Date(driver.blocked_until) > new Date());

const orderLike = (business, address) => ({
  business_address: business.address || {},
  latitude: toNum(address.latitude),
  longitude: toNum(address.longitude),
});

async function activeLoads(db) {
  const { rows } = await db(
    `SELECT driver_id, business_id, COUNT(*)::int AS count
     FROM orders
     WHERE driver_id IS NOT NULL AND status = ANY($1::text[])
     GROUP BY driver_id, business_id`,
    [ACTIVE_ORDER_STATUSES]
  );
  const byDriver = new Map();
  for (const row of rows) {
    const current = byDriver.get(row.driver_id) || { total: 0, businesses: new Set() };
    current.total += Number(row.count) || 0;
    current.businesses.add(row.business_id);
    byDriver.set(row.driver_id, current);
  }
  return byDriver;
}

function loadAllows(load, businessId, maxActive) {
  if (!load) return true;
  if (load.total >= maxActive) return false;
  return load.businesses.size === 0 || load.businesses.has(businessId);
}

async function availableDrivers(db, { business, address }) {
  const drivers = await driverRepo.listNotifiable(db);
  const config = await settingsRepo.getDriverConfig(db);
  const loads = await activeLoads(db);
  const target = orderLike(business, address);

  return drivers
    .filter((driver) => driverCoversOrder(driver, target))
    .filter((driver) => loadAllows(loads.get(driver.user_id), business.id, config.maxActiveOrders))
    .map((driver) => {
      const route = driverRouteDistances(driver, target);
      return {
        id: driver.user_id,
        first_name: driver.first_name,
        last_name: driver.last_name,
        reputation_level: Number(driver.reputation_level) || 0,
        reputation_points: Number(driver.reputation_points) || 0,
        distance_to_store_km: route.base_to_store_km,
        distance_to_customer_km: route.store_to_customer_km,
        total_distance_km: route.total_km,
        service_radius_km: Number(driver.service_radius_km),
        delivery_fee: computeDriverFee(driver, route.total_km),
      };
    })
    .sort(
      (a, b) =>
        a.delivery_fee - b.delivery_fee ||
        b.reputation_level - a.reputation_level ||
        a.total_distance_km - b.total_distance_km
    );
}

async function resolveDriverForCheckout(db, driverId, { business, address }) {
  const driver = await driverRepo.findByUserId(db, driverId);
  if (!driver || !driver.active) {
    throw new ForbiddenError("El repartidor no está activo", "driver_unavailable");
  }
  if (!driver.is_available) {
    throw new ForbiddenError("El repartidor no está disponible", "driver_unavailable");
  }
  if (isBlocked(driver)) {
    throw new ForbiddenError("El repartidor está bloqueado temporalmente", "driver_blocked");
  }
  const baseLat = toNum(driver.base_latitude);
  const baseLng = toNum(driver.base_longitude);
  if (baseLat === null || baseLng === null) {
    throw new ForbiddenError("El repartidor no tiene zona configurada", "driver_without_base");
  }

  const target = orderLike(business, address);
  if (!driverCoversOrder(driver, target)) {
    throw new ForbiddenError(
      "El repartidor no cubre el negocio y el domicilio del cliente",
      "out_of_zone"
    );
  }

  const config = await settingsRepo.getDriverConfig(db);
  const loads = await activeLoads(db);
  if (!loadAllows(loads.get(driver.user_id), business.id, config.maxActiveOrders)) {
    throw new ConflictError(
      "El repartidor ya no tiene capacidad para este pedido",
      "driver_max_active_orders"
    );
  }

  const route = driverRouteDistances(driver, target);
  return {
    driver,
    route,
    deliveryFee: computeDriverFee(driver, route.total_km),
  };
}

export { activeLoads, availableDrivers, resolveDriverForCheckout };
export default { activeLoads, availableDrivers, resolveDriverForCheckout };
