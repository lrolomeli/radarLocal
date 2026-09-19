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

const toSummary = (order, driver, reputation) => {
  const customerLat = toNum(order.latitude);
  const customerLng = toNum(order.longitude);
  const distanceToStore =
    customerLat === null || customerLng === null
      ? null
      : distanceFromBase(
          {
            base_latitude: order.latitude,
            base_longitude: order.longitude,
          },
          order
        );
  const distanceFromDriverToStore = distanceFromBase(driver, order);

  return {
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
    earnings: Number(order.delivery_fee),
    payment_method: order.payment_method,
    created_at: order.created_at,
    client_reputation: reputation
      ? { level: reputation.level, stars: reputation.level }
      : null,
    distance_to_store_km: distanceFromDriverToStore === null ? null : round2(distanceFromDriverToStore),
    distance_to_customer_km: distanceToStore === null ? null : round2(distanceToStore),
  };
};

function exitsDriver(order) {
  return ["accepted", "at_store", "on_the_way", "arrived"].includes(order.status);
}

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
  const reputation = await settingsRepo.getReputationConfig(db);

  return pending
    .filter((order) => !order.driver_id)
    .map((order) => ({ order, distance: distanceFromBase(driver, order) }))
    .filter(({ distance }) => distance !== null && distance <= radiusKm)
    .map(({ order }) => {
      const points = Number(order.client_reputation_points) || 0;
      return toSummary(order, driver, { level: reputationLevel(points, reputation) });
    });
}

async function listActive(db, uid) {
  const all = await orderRepo.findAll(db);
  return all
    .filter((order) => order.driver_id === uid && exitsDriver(order))
    .map((order) => serializeOrder(order));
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

  const activeOrders = await orderRepo.findAll(db);
  const hasActive = activeOrders.some(
    (row) => row.driver_id === user.uid && exitsDriver(row)
  );
  if (hasActive) {
    throw new ConflictError(
      "Ya tienes una entrega activa. Termínala antes de tomar otro pedido.",
      "driver_has_active_order"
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

async function loadOwnOrder(db, uid, orderId) {
  const id = parseInt(orderId, 10);
  if (!id) throw new ValidationError("Pedido inválido", "invalid_order");
  const order = await orderRepo.findById(db, id);
  if (!order || order.driver_id !== uid) {
    throw new ForbiddenError("No tienes este pedido asignado", "not_your_delivery");
  }
  return order;
}

async function advanceOrder(db, user, orderId, { from, to, field }) {
  const order = await loadOwnOrder(db, user.uid, orderId);
  if (!from.includes(order.status)) {
    throw new ConflictError("El pedido no está en el estado esperado", "invalid_status");
  }

  const fields = { status: to };
  if (field) fields[field] = new Date();
  const updated = await orderRepo.updateStatus(db, order.id, fields);
  const full = await orderRepo.findById(db, updated.id);
  emitOrder(full, "order_status_changed");
  await safeNotify(notificationService.notifyOrderStatusChanged(db, full, { actorUid: user.uid }));
  return serializeOrder(full);
}

const atStore = (db, user, orderId) =>
  advanceOrder(db, user, orderId, {
    from: ["accepted"],
    to: "at_store",
    field: "at_store_at",
  });

const onTheWay = (db, user, orderId) =>
  advanceOrder(db, user, orderId, {
    from: ["at_store"],
    to: "on_the_way",
    field: "on_the_way_at",
  });

const arrived = (db, user, orderId) =>
  advanceOrder(db, user, orderId, {
    from: ["on_the_way"],
    to: "arrived",
    field: "arrived_at",
  });

async function deliverOrder(db, user, orderId, code) {
  const order = await loadOwnOrder(db, user.uid, orderId);
  if (order.status !== "arrived") {
    throw new ConflictError("El pedido aún no está en tu domicilio", "invalid_status");
  }
  const expected = String(order.delivery_code || "").trim();
  if (!code || String(code).trim() !== expected) {
    throw new ValidationError("El código de entrega no es correcto", "invalid_delivery_code");
  }

  const updated = await orderRepo.updateStatus(db, order.id, {
    status: "delivered",
    delivered_at: new Date(),
  });
  const full = await orderRepo.findById(db, updated.id);
  await awardReputation(db, full);
  emitOrder(full, "order_status_changed");
  await safeNotify(notificationService.notifyOrderStatusChanged(db, full, { actorUid: user.uid }));
  return serializeOrder(full);
}

async function unfulfillOrder(db, user, orderId, reason) {
  const order = await loadOwnOrder(db, user.uid, orderId);
  if (!["accepted", "at_store"].includes(order.status)) {
    throw new ConflictError("Solo puedes marcarlo antes de salir de la tienda", "invalid_status");
  }

  const updated = await orderRepo.updateStatus(db, order.id, {
    status: "unfulfilled",
    unfulfilled_reason: reason ? String(reason).slice(0, 500) : "Producto no disponible en la tienda",
  });
  const full = await orderRepo.findById(db, updated.id);
  emitOrder(full, "order_status_changed");
  broadcastDrivers();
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
  atStore,
  onTheWay,
  arrived,
  deliverOrder,
  unfulfillOrder,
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
  atStore,
  onTheWay,
  arrived,
  deliverOrder,
  unfulfillOrder,
  notifyDriversInZone,
};
