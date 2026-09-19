import { haversine } from "../../helpers/distance.js";
import { reputationLevel } from "../../helpers/reputation.js";
import { publish } from "./eventsService.js";
import { emitOrder, broadcastDrivers, driverOrderSummary, serializeOrder } from "./orderEvents.js";
import notificationService from "./notificationService.js";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "../errors/AppError.js";
import driverRepo from "../repositories/driverRepository.js";
import orderRepo from "../repositories/orderRepository.js";
import settingsRepo from "../repositories/settingsRepository.js";
import userRepo from "../repositories/userRepository.js";

const toNum = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
};

const NOTE_RADIUS_DEFAULT = 0.5;

const round2 = (n) => Math.round(n * 100) / 100;

const safeNotify = async (promise) => {
  try {
    await promise;
  } catch (err) {
    console.error(`[notify] ${err.message}`);
  }
};

async function getProfile(db, uid) {
  const driver = await driverRepo.findByUserId(db, uid);
  const radiusKm = await settingsRepo.getNumber(
    db,
    "driver_notify_radius_km",
    NOTE_RADIUS_DEFAULT
  );
  return {
    active: Boolean(driver?.active),
    is_available: Boolean(driver?.is_available),
    base_latitude: driver?.base_latitude ?? null,
    base_longitude: driver?.base_longitude ?? null,
    radius_km: radiusKm,
  };
}

const toSummary = (order, distanceKm) => ({
  id: order.id,
  order_number: order.order_number,
  status: order.status,
  business_id: order.business_id,
  business_name: order.business_name,
  business_slug: order.business_slug,
  business_logo: order.business_logo,
  business_address: order.business_address || {},
  items_count: order.items_count,
  subtotal: Number(order.subtotal),
  delivery_fee: Number(order.delivery_fee),
  total: Number(order.total),
  payment_method: order.payment_method,
  created_at: order.created_at,
  items: (order.items || []).map((item) => ({
    product_id: item.product_id,
    name: item.name,
    unit_key: item.unit_key,
    quantity: Number(item.quantity),
    price: Number(item.price),
    subtotal: Number(item.subtotal),
    note: item.note,
  })),
  delivery_distance_km: distanceKm === null ? null : round2(distanceKm),
});

async function notifyDriversInZone(db, order) {
  const orderLat = toNum(order.latitude);
  const orderLng = toNum(order.longitude);
  if (orderLat === null || orderLng === null) return 0;

  const radiusKm = await settingsRepo.getNumber(db, "driver_notify_radius_km", NOTE_RADIUS_DEFAULT);
  const drivers = await driverRepo.listNotifiable(db);

  let notified = 0;
  for (const driver of drivers) {
    const baseLat = toNum(driver.base_latitude);
    const baseLng = toNum(driver.base_longitude);
    if (baseLat === null || baseLng === null) continue;
    if (haversine(orderLat, orderLng, baseLat, baseLng) <= radiusKm) {
      publish(`driver:${driver.user_id}`, "order_available", { order: driverOrderSummary(order) });
      notified++;
    }
  }
  return notified;
}

const distanceFromBase = (driver, order) => {
  const lat = toNum(driver?.base_latitude);
  const lng = toNum(driver?.base_longitude);
  const orderLat = toNum(order.latitude);
  const orderLng = toNum(order.longitude);
  if (lat === null || lng === null || orderLat === null || orderLng === null) return null;
  return haversine(lat, lng, orderLat, orderLng);
};

async function listAvailable(db, uid) {
  const driver = await driverRepo.findByUserId(db, uid);
  if (!driver || !driver.active || !driver.is_available) return [];

  const baseLat = toNum(driver.base_latitude);
  const baseLng = toNum(driver.base_longitude);
  if (baseLat === null || baseLng === null) return [];

  const radiusKm = await settingsRepo.getNumber(db, "driver_notify_radius_km", NOTE_RADIUS_DEFAULT);

  const pending = await orderRepo.findAll(db, { status: "pending" });
  return pending
    .filter((order) => !order.driver_id)
    .map((order) => ({ order, distance: distanceFromBase(driver, order) }))
    .filter(({ distance }) => distance !== null && distance <= radiusKm)
    .map(({ order, distance }) => toSummary(order, distance));
}

async function listActive(db, uid) {
  const orders = await orderRepo.findAll(db, { status: "accepted" });
  return orders
    .filter((order) => order.driver_id === uid)
    .map((order) => {
      const distance = distanceFromBase(
        { base_latitude: order.latitude, base_longitude: order.longitude },
        order
      );
      return { ...order, distance_km: distance };
    });
}

async function history(db, uid) {
  const rows = await driverRepo.historyByDriver(db, uid);
  return rows;
}

async function acceptOrder(db, user, orderId) {
  const id = parseInt(orderId, 10);
  if (!id) throw new ValidationError("Pedido inválido", "invalid_order");

  const driver = await driverRepo.findByUserId(db, user.uid);
  if (!driver || !driver.active) {
    throw new ForbiddenError("No eres repartidor activo", "not_a_driver");
  }
  if (!driver.is_available) {
    throw new ForbiddenError(
      "Estás marcado como no disponible. Actívate para tomar pedidos.",
      "driver_unavailable"
    );
  }

  const order = await orderRepo.findById(db, id);
  if (!order) throw new NotFoundError("Pedido no encontrado");
  if (order.status !== "pending" || order.driver_id) {
    throw new ConflictError("Otro repartidor ya tomó este pedido", "order_already_taken");
  }

  const baseLat = toNum(driver.base_latitude);
  const baseLng = toNum(driver.base_longitude);
  if (baseLat === null || baseLng === null) {
    throw new ValidationError(
      "Configura tu zona de reparto antes de aceptar pedidos",
      "driver_without_base"
    );
  }

  const orderLat = toNum(order.latitude);
  const orderLng = toNum(order.longitude);
  if (orderLat !== null && orderLng !== null) {
    const radiusKm = await settingsRepo.getNumber(db, "driver_notify_radius_km", NOTE_RADIUS_DEFAULT);
    if (haversine(baseLat, baseLng, orderLat, orderLng) > radiusKm) {
      throw new ForbiddenError("Este pedido está fuera de tu zona de reparto", "out_of_zone");
    }
  }

  const { rows } = await db(
    `UPDATE orders
     SET status = 'accepted', driver_id = $1, accepted_at = now(), updated_at = now()
     WHERE id = $2 AND status = 'pending' AND driver_id IS NULL
     RETURNING id`,
    [user.uid, id]
  );
  if (!rows.length) throw new ConflictError("Otro repartidor ya tomó este pedido", "order_already_taken");

  const full = await orderRepo.findById(db, id);
  emitOrder(full, "order_status_changed");
  broadcastDrivers();
  await safeNotify(notificationService.notifyOrderStatusChanged(db, full, { actorUid: user.uid }));
  return serializeOrder(full);
}

async function releaseOrder(db, user, orderId) {
  const id = parseInt(orderId, 10);
  if (!id) throw new ValidationError("Pedido inválido", "invalid_order");

  const { rows } = await db(
    `UPDATE orders
     SET driver_id = NULL, status = 'pending', accepted_at = NULL, updated_at = now()
     WHERE id = $1 AND driver_id = $2 AND status = 'accepted'
     RETURNING id`,
    [id, user.uid]
  );
  if (!rows.length) throw new ConflictError("No tienes este pedido asignado", "not_your_delivery");

  const full = await orderRepo.findById(db, id);
  emitOrder(full, "order_status_changed");
  await notifyDriversInZone(db, full);
  broadcastDrivers();
  return serializeOrder(full);
}

async function deliverOrder(db, user, orderId) {
  const id = parseInt(orderId, 10);
  if (!id) throw new ValidationError("Pedido inválido", "invalid_order");

  const { rows } = await db(
    `UPDATE orders
     SET status = 'delivered', delivered_at = now(), updated_at = now()
     WHERE id = $1 AND driver_id = $2 AND status = 'accepted'
     RETURNING id`,
    [id, user.uid]
  );
  if (!rows.length) throw new ConflictError("No tienes este pedido en reparto", "not_your_delivery");

  const full = await orderRepo.findById(db, id);
  await awardReputation(db, full);
  emitOrder(full, "order_status_changed");
  await safeNotify(notificationService.notifyOrderStatusChanged(db, full, { actorUid: user.uid }));
  return serializeOrder(full);
}

async function awardReputation(db, order) {
  const config = await settingsRepo.getReputationConfig(db);
  const current = await userRepo.findByUid(db, order.user_id);
  const points = Number(current?.reputation_points) || 0;
  const earned = Number(order.subtotal) || 0;
  await userRepo.addReputationPoints(db, order.user_id, earned, reputationLevel(points + earned, config));
}

async function setAvailability(db, uid, payload) {
  const fields = {};
  if (payload.is_available !== undefined) fields.is_available = payload.is_available === true;

  const lat = toNum(payload.base_latitude);
  const lng = toNum(payload.base_longitude);
  if (lat !== null) fields.base_latitude = lat;
  if (lng !== null) fields.base_longitude = lng;

  const updated = await driverRepo.updateAvailability(db, uid, fields);
  const radiusKm = await settingsRepo.getNumber(db, "driver_notify_radius_km", NOTE_RADIUS_DEFAULT);
  return {
    active: Boolean(updated?.active),
    is_available: Boolean(updated?.is_available),
    base_latitude: updated?.base_latitude ?? null,
    base_longitude: updated?.base_longitude ?? null,
    radius_km: radiusKm,
  };
}

export {
  getProfile,
  listAvailable,
  listActive,
  history,
  setAvailability,
  acceptOrder,
  releaseOrder,
  deliverOrder,
  notifyDriversInZone,
  toSummary,
  distanceFromBase,
};
export default {
  getProfile,
  listAvailable,
  listActive,
  history,
  setAvailability,
  acceptOrder,
  releaseOrder,
  deliverOrder,
  notifyDriversInZone,
};
