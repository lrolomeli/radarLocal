import { reputationLevel } from "../../helpers/reputation.js";
import {
  computeDriverFee,
  driverCoversOrder,
  driverRouteDistances,
} from "../../helpers/driverPricing.js";
import { levelFromPoints } from "../../helpers/driverReputation.js";
import { emitOrder, broadcastDrivers, serializeOrder } from "./orderEvents.js";
import { earningsBreakdown } from "./driverSummary.js";
import { expireStalledOrders } from "./driverExpiryService.js";
import { recalculateOrderTotals } from "./orderPricingService.js";
import notificationService from "./notificationService.js";
import { notifyDriverBlocked } from "./driverNotificationService.js";
import superAlerts from "./superAlerts.js";
import couponService from "./couponService.js";
import { awardDriverPoint } from "./driverReputationService.js";
import {
  ACTIVE_ORDER_STATUSES,
  isBlocked,
  safeNotify,
  toNum,
} from "./driverShared.js";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../errors/AppError.js";
import driverRepo from "../repositories/driverRepository.js";
import orderRepo from "../repositories/orderRepository.js";
import productRepo from "../repositories/productRepository.js";
import settingsRepo from "../repositories/settingsRepository.js";
import userRepo from "../repositories/userRepository.js";

async function serializeDriverOrder(db, order) {
  const earnings = await earningsBreakdown(db, order);
  return {
    ...serializeOrder(order),
    earnings: earnings.total,
    earnings_breakdown: earnings,
  };
}

async function listActive(db, uid) {
  await expireStalledOrders(db);
  const all = await orderRepo.findAll(db);
  const active = all.filter(
    (order) => order.driver_id === uid && ACTIVE_ORDER_STATUSES.includes(order.status)
  );
  return Promise.all(active.map((order) => serializeDriverOrder(db, order)));
}

async function history(db, uid) {
  return driverRepo.historyByDriver(db, uid);
}

async function acceptOrder(db, tx, user, orderId) {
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

  const order = await orderRepo.findById(db, id);
  if (!order) throw new NotFoundError("Pedido no encontrado");
  if ((order.fulfillment_channel || "aytencargo") !== "aytencargo") {
    throw new ForbiddenError(
      "Este pedido lo entrega directamente la tienda",
      "order_not_deliverable_by_driver"
    );
  }
  if (order.status !== "pending" || order.driver_id) {
    throw new ConflictError("Otro repartidor ya tomó este pedido", "order_already_taken");
  }
  if (order.requested_driver_id && order.requested_driver_id !== user.uid) {
    throw new ForbiddenError(
      "Este pedido fue solicitado por el cliente a otro repartidor.",
      "requested_for_other_driver"
    );
  }
  if (
    order.requested_driver_id === user.uid &&
    order.driver_offer_expires_at &&
    new Date(order.driver_offer_expires_at) < new Date()
  ) {
    throw new ConflictError("La solicitud expiró", "offer_expired");
  }

  const baseLat = toNum(driver.base_latitude);
  const baseLng = toNum(driver.base_longitude);
  if (baseLat === null || baseLng === null) {
    throw new ValidationError(
      "Configura tu zona de reparto antes de aceptar pedidos",
      "driver_without_base"
    );
  }
  if (!driverCoversOrder(driver, order)) {
    throw new ForbiddenError("Este pedido está fuera de tu zona de reparto", "out_of_zone");
  }

  const route = driverRouteDistances(driver, order);
  const deliveryFee = route ? computeDriverFee(driver, route.total_km) : 0;
  const config = await settingsRepo.getDriverConfig(db);
  const maxActive = config.maxActiveOrders;

  await tx(async (q) => {
    await q("SELECT user_id FROM drivers WHERE user_id = $1 FOR UPDATE", [user.uid]);
    const { rows: locked } = await q(
      "SELECT id, status, driver_id, requested_driver_id FROM orders WHERE id = $1 FOR UPDATE",
      [id]
    );
    const current = locked[0];
    if (!current || current.status !== "pending" || current.driver_id) {
      throw new ConflictError("Otro repartidor ya tomó este pedido", "order_already_taken");
    }
    if (current.requested_driver_id && current.requested_driver_id !== user.uid) {
      throw new ConflictError(
        "Este pedido está reservado para otro repartidor",
        "requested_for_other_driver"
      );
    }
    const { rows: active } = await q(
      `SELECT business_id FROM orders
       WHERE driver_id = $1 AND status = ANY($2::text[])`,
      [user.uid, ACTIVE_ORDER_STATUSES]
    );
    if (active.length >= maxActive) {
      throw new ConflictError(
        `Ya tienes ${maxActive} entregas activas. Completa alguna antes de tomar otra.`,
        "driver_max_active_orders"
      );
    }
    if (active.some((row) => row.business_id !== order.business_id)) {
      throw new ForbiddenError(
        "Solo puedes agrupar pedidos de la misma tienda mientras tengas una entrega activa.",
        "driver_other_business"
      );
    }
    await recalculateOrderTotals(q, order, { deliveryFee });
    const updated = await orderRepo.updateStatus(q, id, {
      status: "accepted",
      driver_id: user.uid,
      requested_driver_id: null,
      driver_offer_expires_at: null,
      accepted_at: new Date(),
    });
    if (!updated) {
      throw new ConflictError("Otro repartidor ya tomó este pedido", "order_already_taken");
    }
  });

  const full = await orderRepo.findById(db, id);
  emitOrder(full, "order_status_changed");
  broadcastDrivers();
  await safeNotify(notificationService.notifyOrderStatusChanged(db, full, { actorUid: user.uid }));
  return serializeDriverOrder(db, full);
}

async function releaseOrder(db, tx, user, orderId) {
  const id = parseInt(orderId, 10);
  if (!id) throw new ValidationError("Pedido inválido", "invalid_order");

  await tx(async (q) => {
    const { rows } = await q(
      `SELECT * FROM orders
       WHERE id = $1 AND driver_id = $2
         AND status IN ('accepted', 'at_store', 'on_the_way', 'arrived')
       FOR UPDATE`,
      [id, user.uid]
    );
    if (!rows.length) {
      throw new ConflictError("No tienes este pedido asignado", "not_your_delivery");
    }
    await recalculateOrderTotals(q, rows[0], { deliveryFee: 0 });
    await orderRepo.updateStatus(q, id, {
      driver_id: null,
      status: "pending",
      requested_driver_id: null,
      driver_offer_expires_at: null,
      accepted_at: null,
      at_store_at: null,
      on_the_way_at: null,
      arrived_at: null,
    });
  });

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
  broadcastDrivers();
  await safeNotify(notificationService.notifyOrderWaitingDriver(db, full));
  await safeNotify(superAlerts.notifyNoDriverAvailable(db, full));

  if (blockedUntil) {
    await safeNotify(
      notifyDriverBlocked(db, user.uid, { blockedUntil, order: full })
    );
  }

  return serializeDriverOrder(db, full);
}

async function rejectOrder(db, tx, user, orderId) {
  const id = parseInt(orderId, 10);
  if (!id) throw new ValidationError("Pedido inválido", "invalid_order");

  await tx(async (q) => {
    const { rows } = await q(
      `SELECT * FROM orders
       WHERE id = $1 AND status = 'pending' AND driver_id IS NULL
         AND requested_driver_id = $2
       FOR UPDATE`,
      [id, user.uid]
    );
    if (!rows.length) {
      throw new ConflictError(
        "No tienes una solicitud pendiente para este pedido",
        "not_requested_driver"
      );
    }
    await recalculateOrderTotals(q, rows[0], { deliveryFee: 0 });
    await orderRepo.updateStatus(q, id, {
      requested_driver_id: null,
      driver_offer_expires_at: null,
    });
  });

  const full = await orderRepo.findById(db, id);
  emitOrder(full, "order_status_changed");
  broadcastDrivers();
  await safeNotify(notificationService.notifyOrderWaitingDriver(db, full));
  await safeNotify(superAlerts.notifyNoDriverAvailable(db, full));
  return serializeDriverOrder(db, full);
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
  return serializeDriverOrder(db, full);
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
  await couponService.grantLoyalty(db, full.user_id);
  await awardDriverPoint(db, user.uid);
  emitOrder(full, "order_status_changed");
  await safeNotify(notificationService.notifyOrderStatusChanged(db, full, { actorUid: user.uid }));
  return serializeDriverOrder(db, full);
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
      unfulfilled_reason: reason
        ? String(reason).slice(0, 500)
        : "Producto no disponible en la tienda",
    });
  });
  const full = await orderRepo.findById(db, updated.id);
  emitOrder(full, "order_status_changed");
  broadcastDrivers();
  await safeNotify(notificationService.notifyOrderStatusChanged(db, full, { actorUid: user.uid }));
  return serializeDriverOrder(db, full);
}

async function awardCustomerReputation(db, order) {
  const config = await settingsRepo.getReputationConfig(db);
  const current = await userRepo.findByUid(db, order.user_id);
  const points = Number(current?.reputation_points) || 0;
  const earned = Number(order.subtotal) || 0;
  await userRepo.addReputationPoints(
    db,
    order.user_id,
    earned,
    reputationLevel(points + earned, config)
  );
}

export {
  serializeDriverOrder,
  listActive,
  history,
  acceptOrder,
  releaseOrder,
  rejectOrder,
  atStore,
  onTheWay,
  arrived,
  deliverOrder,
  unfulfillOrder,
  awardCustomerReputation,
};
export default {
  serializeDriverOrder,
  listActive,
  history,
  acceptOrder,
  releaseOrder,
  rejectOrder,
  atStore,
  onTheWay,
  arrived,
  deliverOrder,
  unfulfillOrder,
  awardCustomerReputation,
};
