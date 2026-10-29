import { driverCoversOrder } from "../../helpers/driverPricing.js";
import { availableDrivers, activeLoads } from "./driverAvailabilityService.js";
import { notifyDriverSelected } from "./driverRequestService.js";
import { broadcastDrivers } from "./orderEvents.js";
import { toNum } from "./driverShared.js";
import orderRepo from "../repositories/orderRepository.js";
import businessRepo from "../repositories/businessRepository.js";
import settingsRepo from "../repositories/settingsRepository.js";

async function reserveOrderForDriver(db, orderId, driverId, offerTimeout) {
  const expiresAt = new Date(Date.now() + offerTimeout * 60 * 1000);
  const { rows } = await db(
    `UPDATE orders
     SET requested_driver_id = $1, driver_offer_expires_at = $2, updated_at = now()
     WHERE id = $3
       AND status = 'pending'
       AND driver_id IS NULL
       AND requested_driver_id IS NULL
       AND auto_assign = true
     RETURNING id`,
    [driverId, expiresAt, orderId]
  );
  return rows.length > 0;
}

async function offerOrder(db, order, driverId) {
  const offerTimeout = await settingsRepo.getDriverOfferTimeoutMinutes(db);
  const reserved = await reserveOrderForDriver(db, order.id, driverId, offerTimeout);
  if (!reserved) return null;
  const full = await orderRepo.findById(db, order.id);
  if (!full) return null;
  await notifyDriverSelected(db, full, driverId);
  broadcastDrivers();
  return full;
}

async function offerAutoOrder(db, { order, business, address, excludeDriverId = null }) {
  const drivers = await availableDrivers(db, {
    business,
    address,
    subtotal: order.subtotal,
    mode: order.commission_mode,
    excludeDriverId,
  });
  for (const driver of drivers) {
    const offered = await offerOrder(db, order, driver.id);
    if (offered) return offered;
  }
  return null;
}

const loadAllows = (load, businessId, maxActive) => {
  if (!load) return true;
  if (load.total >= maxActive) return false;
  return load.businesses.size === 0 || load.businesses.has(businessId);
};

async function offerPendingOrderToDriver(db, driver) {
  if (!driver?.user_id || !driver.active || !driver.is_available) return null;
  const baseLat = toNum(driver.base_latitude);
  const baseLng = toNum(driver.base_longitude);
  if (baseLat === null || baseLng === null) return null;

  const config = await settingsRepo.getDriverConfig(db);
  const load = (await activeLoads(db)).get(driver.user_id);
  if (load && load.total >= config.maxActiveOrders) return null;

  const pending = await orderRepo.findAll(db, {
    status: "pending",
    fulfillmentChannel: "aytencargo",
  });
  const candidates = pending
    .filter((order) => order.auto_assign === true)
    .filter((order) => !order.driver_id && !order.requested_driver_id)
    .filter((order) => driverCoversOrder(driver, order))
    .filter((order) => loadAllows(load, order.business_id, config.maxActiveOrders))
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

  for (const order of candidates) {
    const offered = await offerOrder(db, order, driver.user_id);
    if (offered) return offered;
  }
  return null;
}

async function offerOrderToNextDriver(db, order, { excludeDriverId = null } = {}) {
  const business = await businessRepo.findById(db, order.business_id);
  if (!business) return null;
  return offerAutoOrder(db, {
    order,
    business,
    address: { latitude: order.latitude, longitude: order.longitude },
    excludeDriverId,
  });
}

export { offerAutoOrder, offerPendingOrderToDriver, offerOrderToNextDriver };
export default { offerAutoOrder, offerPendingOrderToDriver, offerOrderToNextDriver };
