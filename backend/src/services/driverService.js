import { haversine } from "../../helpers/distance.js";
import { reputationLevel } from "../../helpers/reputation.js";
import {
  levelFromPoints,
  maxEarningsForLevel,
  commissionShare,
} from "../../helpers/driverReputation.js";
import { publish } from "./eventsService.js";
import { emitOrder, broadcastDrivers, driverOrderSummary, serializeOrder } from "./orderEvents.js";
import notificationService from "./notificationService.js";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "../errors/AppError.js";
import driverRepo from "../repositories/driverRepository.js";
import orderRepo from "../repositories/orderRepository.js";
import productRepo from "../repositories/productRepository.js";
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

const isBlockedRow = (driver) =>
  Boolean(driver.blocked_until && new Date(driver.blocked_until) > new Date());

async function higherLevelDrivers(db, uid, level, driverConfig) {
  const drivers = await driverRepo.listNotifiable(db);
  return drivers
    .filter((driver) => driver.user_id !== uid)
    .filter((driver) => !isBlockedRow(driver))
    .map((driver) => ({
      ...driver,
      level: levelFromPoints(driver.reputation_points, driverConfig),
    }))
    .filter((driver) => driver.level > level);
}

const hasHigherInZone = (higherDrivers, order, radiusKm) => {
  const orderLat = toNum(order.latitude);
  const orderLng = toNum(order.longitude);
  if (orderLat === null || orderLng === null) return false;
  return higherDrivers.some((driver) => {
    const lat = toNum(driver.base_latitude);
    const lng = toNum(driver.base_longitude);
    if (lat === null || lng === null) return false;
    return haversine(orderLat, orderLng, lat, lng) <= radiusKm;
  });
};

async function getProfile(db, uid) {
  const driver = await driverRepo.findByUserId(db, uid);
  const radiusKm = await settingsRepo.getNumber(
    db,
    "driver_notify_radius_km",
    NOTE_RADIUS_DEFAULT
  );
  const config = await settingsRepo.getDriverConfig(db);
  const level = levelFromPoints(driver?.reputation_points ?? 0, config);
  const higherDrivers = await higherLevelDrivers(db, uid, level, config);
  const blockedUntil = driver?.blocked_until ? new Date(driver.blocked_until) : null;
  const blocked = Boolean(blockedUntil && blockedUntil > new Date());
  return {
    active: Boolean(driver?.active),
    is_available: Boolean(driver?.is_available),
    base_latitude: driver?.base_latitude ?? null,
    base_longitude: driver?.base_longitude ?? null,
    radius_km: radiusKm,
    reputation_points: Number(driver?.reputation_points) || 0,
    reputation_level: level,
    max_earnings: higherDrivers.length ? maxEarningsForLevel(level) : null,
    blocked,
    blocked_until: blocked ? blockedUntil : null,
  };
}

async function earningsBreakdown(db, order) {
  const config = await settingsRepo.getDriverConfig(db);
  const deliveryFee = Number(order.delivery_fee) || 0;
  const commission = commissionShare(order.commission_amount, config.commissionShare);
  return {
    delivery_fee: deliveryFee,
    commission,
    total: Math.round((deliveryFee + commission) * 100) / 100,
  };
}

async function isBlocked(db, uid) {
  const driver = await driverRepo.findByUserId(db, uid);
  if (!driver?.blocked_until) return false;
  return new Date(driver.blocked_until) > new Date();
}

const toSummary = async (db, order, driver, reputation) => {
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
  const earnings = await earningsBreakdown(db, order);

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
    earnings: earnings.total,
    earnings_breakdown: earnings,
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

  const inZone = [];
  for (const driver of drivers) {
    const baseLat = toNum(driver.base_latitude);
    const baseLng = toNum(driver.base_longitude);
    if (baseLat === null || baseLng === null) continue;
    if (haversine(orderLat, orderLng, baseLat, baseLng) <= radiusKm) {
      publish(`driver:${driver.user_id}`, "order_available", { order: driverOrderSummary(order) });
      inZone.push(driver);
    }
  }

  if (inZone.length) {
    await safeNotify(notificationService.notifyDriversOrderAvailable(db, order, inZone));
  }
  return inZone.length;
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
  if (await isBlocked(db, uid)) return [];

  const baseLat = toNum(driver.base_latitude);
  const baseLng = toNum(driver.base_longitude);
  if (baseLat === null || baseLng === null) return [];

  const radiusKm = await settingsRepo.getNumber(db, "driver_notify_radius_km", NOTE_RADIUS_DEFAULT);
  const reputation = await settingsRepo.getReputationConfig(db);
  const driverConfig = await settingsRepo.getDriverConfig(db);
  const level = levelFromPoints(driver.reputation_points, driverConfig);
  const maxEarnings = maxEarningsForLevel(level);
  const higherDrivers = await higherLevelDrivers(db, uid, level, driverConfig);

  const pending = await orderRepo.findAll(db, { status: "pending" });
  const candidates = pending
    .filter((order) => !order.driver_id)
    .map((order) => ({ order, distance: distanceFromBase(driver, order) }))
    .filter(({ distance }) => distance !== null && distance <= radiusKm);

  const summaries = [];
  for (const { order } of candidates) {
    const points = Number(order.client_reputation_points) || 0;
    const summary = await toSummary(db, order, driver, {
      level: reputationLevel(points, reputation),
    });
    if (summary.earnings <= maxEarnings || !hasHigherInZone(higherDrivers, order, radiusKm)) {
      summaries.push(summary);
    }
  }
  return summaries;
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
  if (await isBlocked(db, user.uid)) {
    throw new ForbiddenError(
      "Tienes un bloqueo temporal por rechazar un pedido en nivel 0.",
      "driver_blocked"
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
     SET driver_id = NULL, status = 'pending', accepted_at = NULL,
         at_store_at = NULL, on_the_way_at = NULL, arrived_at = NULL, updated_at = now()
     WHERE id = $1 AND driver_id = $2
       AND status IN ('accepted', 'at_store', 'on_the_way', 'arrived')
     RETURNING id`,
    [id, user.uid]
  );
  if (!rows.length) throw new ConflictError("No tienes este pedido asignado", "not_your_delivery");

  const driverConfig = await settingsRepo.getDriverConfig(db);
  const driver = await driverRepo.findByUserId(db, user.uid);
  const points = Math.max(0, (Number(driver?.reputation_points) || 0) - 1);
  const level = levelFromPoints(points, driverConfig);

  let blockedUntil = null;
  if (level <= 0) {
    blockedUntil = new Date(Date.now() + driverConfig.blockDays * 24 * 60 * 60 * 1000);
  }
  await driverRepo.setReputation(db, user.uid, points, level, blockedUntil);

  const full = await orderRepo.findById(db, id);
  emitOrder(full, "order_status_changed");
  await notifyDriversInZone(db, full);
  broadcastDrivers();

  if (blockedUntil) {
    await safeNotify(notificationService.notifyDriverBlocked(db, user.uid, { blockedUntil, order: full }));
  }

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
  await awardCustomerReputation(db, full);
  await awardDriverPoint(db, user.uid);
  emitOrder(full, "order_status_changed");
  await safeNotify(notificationService.notifyOrderStatusChanged(db, full, { actorUid: user.uid }));
  return serializeOrder(full);
}

async function unfulfillOrder(db, tx, user, orderId, reason) {
  const order = await loadOwnOrder(db, user.uid, orderId);
  if (!["accepted", "at_store"].includes(order.status)) {
    throw new ConflictError("Solo puedes marcarlo antes de salir de la tienda", "invalid_status");
  }

  const updated = await tx(async (q) => {
    for (const item of order.items || []) {
      if (item.stock_tracked) await productRepo.restoreStock(q, item.product_id, item.quantity);
    }
    return orderRepo.updateStatus(q, order.id, {
      status: "unfulfilled",
      unfulfilled_reason: reason ? String(reason).slice(0, 500) : "Producto no disponible en la tienda",
    });
  });
  const full = await orderRepo.findById(db, updated.id);
  emitOrder(full, "order_status_changed");
  broadcastDrivers();
  await safeNotify(notificationService.notifyOrderStatusChanged(db, full, { actorUid: user.uid }));
  return serializeOrder(full);
}

async function awardCustomerReputation(db, order) {
  const config = await settingsRepo.getReputationConfig(db);
  const current = await userRepo.findByUid(db, order.user_id);
  const points = Number(current?.reputation_points) || 0;
  const earned = Number(order.subtotal) || 0;
  await userRepo.addReputationPoints(db, order.user_id, earned, reputationLevel(points + earned, config));
}

async function awardDriverPoint(db, uid) {
  const driverConfig = await settingsRepo.getDriverConfig(db);
  const driver = await driverRepo.findByUserId(db, uid);
  const points = (Number(driver?.reputation_points) || 0) + 1;
  const level = levelFromPoints(points, driverConfig);
  await driverRepo.setReputation(db, uid, points, level, null);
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
  awardDriverPoint,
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
  awardDriverPoint,
  notifyDriversInZone,
};
