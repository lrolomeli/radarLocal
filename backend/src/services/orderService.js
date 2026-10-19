import { haversine } from "../../helpers/distance.js";
import { computeDeliveryFee } from "../../helpers/delivery.js";
import { computeServiceCommission } from "../../helpers/pricing.js";
import { reputationLevel } from "../../helpers/reputation.js";
import { isWithinHours } from "./hoursService.js";
import { emitOrder, broadcastDrivers, serializeOrder } from "./orderEvents.js";
import { assertWithinReputationLimit, getReputation } from "./orderReputation.js";
import notificationService from "./notificationService.js";
import superAlerts from "./superAlerts.js";
import driverService from "./driverService.js";
import couponService from "./couponService.js";
import { resolveDiscount } from "./discountService.js";
import { isBusinessAdmin, loadOrderForUser, applyStock } from "./orderAccess.js";
import { lockAndAssertNotSuspended } from "./suspension.js";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "../errors/AppError.js";
import businessRepo from "../repositories/businessRepository.js";
import addressRepo from "../repositories/addressRepository.js";
import settingsRepo from "../repositories/settingsRepository.js";
import orderRepo from "../repositories/orderRepository.js";
import userRepo from "../repositories/userRepository.js";

const OUT_OF_RANGE_MESSAGE =
  "Tu ubicación supera la distancia de reparto del negocio";

const ORDER_PROXIMITY_RADIUS_M = 100;
const CURRENT_LOCATION_REQUIRED_MESSAGE = "Necesitamos tu ubicación actual para confirmar el pedido";
const LOCATION_MISMATCH_MESSAGE = "No estás en tu dirección de entrega. Acércate o elige otra dirección";

const toNum = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
};

const safeNotify = async (promise) => {
  try {
    await promise;
  } catch (err) {
    console.error(`[notify] ${err.message}`);
  }
};

async function validateAndPrice(db, user, payload, { excludeOrderId = null, existingOrder = null } = {}) {
  const businessId = parseInt(payload.business_id, 10);
  if (!businessId) throw new ValidationError("El negocio es requerido", "business_required");

  const items = Array.isArray(payload.items) ? payload.items : [];
  if (!items.length) throw new ValidationError("El carrito está vacío", "empty_cart");

  const business = await businessRepo.findById(db, businessId);
  if (!business || !business.active) throw new NotFoundError("Negocio no encontrado");
  if (business.orders_paused) {
    throw new ForbiddenError(
      "El negocio no está aceptando pedidos por ahora. Pronto estaremos de vuelta.",
      "orders_paused"
    );
  }

  const addressId = parseInt(payload.address_id, 10);
  const address = addressId
    ? await addressRepo.findByIdAndUserId(db, addressId, user.uid)
    : await addressRepo.findActiveByUserId(db, user.uid);
  if (!address) throw new ValidationError("La dirección de entrega no es válida", "address_invalid");

  const hours = isWithinHours(business.hours, business.timezone);
  if (!hours.open) {
    throw new ForbiddenError("El negocio está cerrado en este momento", "outside_hours");
  }

  const addressLat = toNum(address.latitude);
  const addressLng = toNum(address.longitude);
  const businessLat = toNum(business.address?.latitude);
  const businessLng = toNum(business.address?.longitude);

  if (addressLat === null || addressLng === null) {
    throw new ValidationError(
      "Tu dirección no tiene ubicación en el mapa. Edítala y marca el pin.",
      "address_without_location"
    );
  }
  if (businessLat === null || businessLng === null) {
    throw new ForbiddenError(
      "Este negocio todavía no tiene ubicación configurada",
      "business_without_location"
    );
  }

  const distanceKm = haversine(addressLat, addressLng, businessLat, businessLng);
  const maxDistance = Number(business.delivery_max_distance_km);
  if (distanceKm > maxDistance) {
    throw new ForbiddenError(OUT_OF_RANGE_MESSAGE, "delivery_out_of_range");
  }

  const ids = [...new Set(items.map((item) => parseInt(item.product_id, 10)).filter(Boolean))];
  if (!ids.length) throw new ValidationError("Los productos son inválidos", "invalid_items");

  const { rows: products } = await db(
    `SELECT id, name, price, unit_key, available, stock
     FROM products
     WHERE business_id = $1 AND id = ANY($2::int[])`,
    [businessId, ids]
  );
  const byId = new Map(products.map((p) => [p.id, p]));
  const commissionRate = await settingsRepo.getCommissionRate(db);

  const priced = [];
  let subtotal = 0;
  let rawCount = 0;

  for (const item of items) {
    const productId = parseInt(item.product_id, 10);
    const product = byId.get(productId);
    if (!product) {
      throw new ValidationError("Uno de los productos ya no está disponible", "product_unavailable");
    }
    if (!product.available) {
      throw new ValidationError(`"${product.name}" ya no está disponible`, "product_unavailable");
    }
    const quantity = Number(item.quantity);
    if (!quantity || Number.isNaN(quantity) || quantity <= 0) {
      throw new ValidationError(`Cantidad inválida para "${product.name}"`, "invalid_quantity");
    }
    const stockTracked = product.stock !== null && product.stock !== undefined;
    if (stockTracked && quantity > Number(product.stock)) {
      throw new ValidationError(
        `"${product.name}" no tiene suficiente existencia`,
        "insufficient_stock"
      );
    }
    const price = Number(product.price);
    const lineSubtotal = Math.round(price * quantity * 100) / 100;
    subtotal += lineSubtotal;
    rawCount += quantity;
    priced.push({
      product_id: product.id,
      name: product.name,
      unit_key: product.unit_key,
      quantity,
      price,
      subtotal: lineSubtotal,
      note: item.note ? String(item.note).slice(0, 300) : null,
      variant_label: item.variant_label ? String(item.variant_label).slice(0, 160) : null,
      stock_tracked: stockTracked,
    });
  }

  subtotal = Math.round(subtotal * 100) / 100;
  const itemsCount = Math.ceil(rawCount);
  const maxItems = await settingsRepo.getOrderMaxItems(db);
  if (itemsCount > maxItems) {
    throw new ValidationError(
      `Puedes pedir hasta ${maxItems} artículos por pedido`,
      "too_many_items"
    );
  }
  const commissionAmount = computeServiceCommission(subtotal, commissionRate);
  const [blockMeters, blockPrice] = await Promise.all([
    settingsRepo.getDeliveryBlockMeters(db),
    settingsRepo.getDeliveryBlockPrice(db),
  ]);
  const deliveryFee =
    Math.round(computeDeliveryFee(distanceKm, { blockMeters, blockPrice }) * 100) / 100;

  const discount = await resolveDiscount(db, user, {
    businessId,
    commissionAmount,
    deliveryFee,
    payload,
    excludeOrderId,
    existingOrder,
  });

  const total =
    Math.round((subtotal + commissionAmount + deliveryFee - discount.discountAmount) * 100) / 100;
  const reputationAmount = subtotal;
  const reputation = business.reputation_exempt
    ? await getReputation(db, user.uid, { excludeOrderId })
    : await assertWithinReputationLimit(db, user.uid, reputationAmount, { excludeOrderId });

  return {
    business,
    address,
    items: priced,
    itemsCount,
    subtotal,
    deliveryFee,
    total,
    commissionAmount,
    discountKind: discount.discountKind,
    discountAmount: discount.discountAmount,
    couponRedemptionId: discount.couponRedemptionId,
    availableCoupons: discount.availableCoupons,
    reputationAmount,
    distanceKm: Math.round(distanceKm * 100) / 100,
    reputation,
  };
}

async function quote(db, user, payload) {
  const result = await validateAndPrice(db, user, payload);
  return {
    business: {
      id: result.business.id,
      slug: result.business.slug,
      name: result.business.name,
      logo: result.business.logo,
    },
    address_id: result.address.id,
    distance_km: result.distanceKm,
    items_count: result.itemsCount,
    subtotal: result.subtotal,
    commission_amount: result.commissionAmount,
    delivery_fee: result.deliveryFee,
    discount_kind: result.discountKind,
    discount_amount: result.discountAmount,
    available_coupons: result.availableCoupons.map((coupon) => ({
      id: coupon.id,
      code: coupon.code,
      description: coupon.description || "",
      business_id: coupon.business_id ?? null,
      covers_service: coupon.covers_service === true,
    })),
    total: result.total,
    items: result.items,
    proximity_radius_m: ORDER_PROXIMITY_RADIUS_M,
    reputation_exempt: result.business.reputation_exempt === true,
    reputation: {
      points: result.reputation.points,
      level: result.reputation.level,
      limit: result.reputation.limit,
      outstanding: result.reputation.outstanding,
      available: result.reputation.available,
    },
  };
}

function assertCustomerNearby(address, payload) {
  const currentLat = toNum(payload.current_latitude);
  const currentLng = toNum(payload.current_longitude);
  if (currentLat === null || currentLng === null) {
    throw new ValidationError(CURRENT_LOCATION_REQUIRED_MESSAGE, "current_location_required");
  }
  const addressLat = toNum(address.latitude);
  const addressLng = toNum(address.longitude);
  const distanceM = haversine(currentLat, currentLng, addressLat, addressLng) * 1000;
  const accuracy = toNum(payload.current_accuracy) ?? 0;
  const tolerance = Math.min(Math.max(accuracy, 0), ORDER_PROXIMITY_RADIUS_M);
  if (distanceM - tolerance > ORDER_PROXIMITY_RADIUS_M) {
    throw new ForbiddenError(LOCATION_MISMATCH_MESSAGE, "location_mismatch");
  }
}

async function create(db, tx, user, payload) {
  const { created, result } = await tx(async (q) => {
    await lockAndAssertNotSuspended(q, user.uid);
    const priced = await validateAndPrice(q, user, payload);
    assertCustomerNearby(priced.address, payload);
    await applyStock(q, priced.business.id, priced.items, "decrement");
    const order = await orderRepo.createOrder(q, {
      user_id: user.uid,
      business_id: priced.business.id,
      address_id: priced.address.id,
      items_count: priced.itemsCount,
      subtotal: priced.subtotal,
      delivery_fee: priced.deliveryFee,
      total: priced.total,
      commission_amount: priced.commissionAmount,
      discount_amount: priced.discountAmount,
      discount_kind: priced.discountKind,
      coupon_redemption_id: priced.couponRedemptionId,
      reputation_amount: priced.reputationAmount,
      payment_method: "cash",
    });
    await orderRepo.insertItems(q, order.id, priced.items);
    await couponService.syncOrderDiscount(q, null, priced.couponRedemptionId, order.id);
    return { created: order, result: priced };
  });

  const full = await orderRepo.findById(db, created.id);
  emitOrder(full, "order_created");
  await driverService.notifyDriversInZone(db, full);
  await safeNotify(notificationService.notifyOrderCreated(db, full));
  await safeNotify(superAlerts.notifyOrderCreated(db, full));

  return {
    order: serializeOrder(full),
    business: {
      id: result.business.id,
      slug: result.business.slug,
      name: result.business.name,
      logo: result.business.logo,
    },
  };
}

async function listMine(db, user) {
  const rows = await orderRepo.findByUser(db, user.uid);
  return rows.map((order) => serializeOrder(order, { includeDriverPhone: true }));
}

async function getOrder(db, user, orderId) {
  const { order, isSuper } = await loadOrderForUser(db, user, orderId);
  return serializeOrder(order, {
    includeDriverPhone: true,
    includeContacts: isSuper,
    forceDriverPhone: isSuper,
  });
}

async function cancel(db, tx, user, orderId) {
  const { order, isSuper, isOwner } = await loadOrderForUser(db, user, orderId, {
    requireOwnership: false,
  });
  if (!isOwner && !isSuper) {
    throw new ForbiddenError("Solo el cliente o un super admin pueden cancelar", "forbidden");
  }
  if (order.status === "delivered") {
    throw new ConflictError("Un pedido entregado no se puede cancelar", "order_delivered");
  }
  if (order.status === "cancelled") {
    throw new ConflictError("El pedido ya está cancelado", "already_cancelled");
  }
  if (!isSuper && order.status !== "pending") {
    throw new ForbiddenError(
      "Solo puedes cancelar mientras el negocio no haya aceptado tu pedido",
      "order_not_pending"
    );
  }

  const updated = await tx(async (q) => {
    await applyStock(q, order.business_id, order.items, "restore");
    await couponService.restoreForOrder(q, order);
    return orderRepo.updateStatus(q, order.id, { status: "cancelled", driver_id: null });
  });
  const full = await orderRepo.findById(db, updated.id);
  emitOrder(full, "order_status_changed");
  broadcastDrivers();
  await safeNotify(notificationService.notifyOrderStatusChanged(db, full, { actorUid: user.uid }));
  await safeNotify(superAlerts.notifyOrderCancelledByCustomer(db, full, { actorUid: user.uid }));
  return serializeOrder(full);
}

async function update(db, tx, user, orderId, payload) {
  const { order } = await loadOrderForUser(db, user, orderId, { requireOwnership: true });
  if (order.status !== "pending") {
    throw new ForbiddenError(
      "Solo puedes modificar tu pedido mientras el negocio no lo haya aceptado",
      "order_not_pending"
    );
  }

  await tx(async (q) => {
    await lockAndAssertNotSuspended(q, user.uid);
    await applyStock(q, order.business_id, order.items, "restore");
    const discount =
      payload.discount !== undefined
        ? payload.discount
        : order.discount_kind
        ? { kind: order.discount_kind, redemption_id: order.coupon_redemption_id }
        : null;
    const priced = await validateAndPrice(
      q,
      user,
      {
        business_id: order.business_id,
        address_id: payload.address_id ?? order.address_id,
        items: payload.items,
        discount,
      },
      { excludeOrderId: order.id, existingOrder: order }
    );
    await applyStock(q, order.business_id, priced.items, "decrement");
    await orderRepo.deleteItems(q, order.id);
    await orderRepo.insertItems(q, order.id, priced.items);
    await orderRepo.updateTotals(q, order.id, {
      items_count: priced.itemsCount,
      subtotal: priced.subtotal,
      delivery_fee: priced.deliveryFee,
      total: priced.total,
      commission_amount: priced.commissionAmount,
      discount_amount: priced.discountAmount,
      discount_kind: priced.discountKind,
      coupon_redemption_id: priced.couponRedemptionId,
      reputation_amount: priced.reputationAmount,
      address_id: priced.address.id,
    });
    await couponService.syncOrderDiscount(q, order, priced.couponRedemptionId, order.id);
  });

  const full = await orderRepo.findById(db, order.id);
  emitOrder(full, "order_modified");
  await safeNotify(notificationService.notifyOrderModified(db, full));
  return serializeOrder(full);
}

async function accept(db, user, orderId) {
  const { order } = await loadOrderForUser(db, user, orderId);
  if (order.status !== "pending" || order.driver_id) {
    throw new ConflictError("Otro repartidor ya tomó este pedido", "order_already_taken");
  }

  const { rows } = await db(
    `UPDATE orders
     SET status = 'accepted', driver_id = $1, accepted_at = now(), updated_at = now()
     WHERE id = $2 AND status = 'pending' AND driver_id IS NULL
     RETURNING id`,
    [user.uid, order.id]
  );
  if (!rows.length) throw new ConflictError("Otro repartidor ya tomó este pedido", "order_already_taken");

  const full = await orderRepo.findById(db, order.id);
  emitOrder(full, "order_status_changed");
  return serializeOrder(full);
}

async function awardReputation(db, order) {
  const config = await settingsRepo.getReputationConfig(db);
  const current = await userRepo.findByUid(db, order.user_id);
  const points = Number(current?.reputation_points) || 0;
  const earned = Number(order.reputation_amount ?? order.subtotal) || 0;
  const nextPoints = points + earned;
  const level = reputationLevel(nextPoints, config);
  await userRepo.addReputationPoints(db, order.user_id, earned, level);
}

async function deliver(db, user, orderId) {
  const { order, isSuper } = await loadOrderForUser(db, user, orderId);
  if (order.status !== "accepted") {
    throw new ConflictError("El pedido no está en reparto", "order_not_accepted");
  }
  if (order.driver_id && order.driver_id !== user.uid && !isSuper) {
    throw new ForbiddenError("Este pedido lo está entregando otra persona", "not_your_delivery");
  }

  const updated = await orderRepo.updateStatus(db, order.id, {
    status: "delivered",
    delivered_at: new Date(),
  });
  await awardReputation(db, updated);
  await couponService.grantLoyalty(db, updated.user_id);
  await driverService.awardDriverPoint(db, updated.driver_id);
  const full = await orderRepo.findById(db, updated.id);
  emitOrder(full, "order_status_changed");
  return serializeOrder(full);
}

async function unfulfill(db, tx, user, orderId, reason) {
  const { order, isSuper } = await loadOrderForUser(db, user, orderId);
  if (!isSuper && !(await isBusinessAdmin(db, user.uid, order.business_id))) {
    throw new ForbiddenError("No puedes marcar este pedido como no surtido", "forbidden");
  }
  if (["delivered", "cancelled"].includes(order.status)) {
    throw new ConflictError("El pedido ya está cerrado", "order_closed");
  }

  const updated = await tx(async (q) => {
    await applyStock(q, order.business_id, order.items, "restore");
    await couponService.restoreForOrder(q, order);
    return orderRepo.updateStatus(q, order.id, {
      status: "unfulfilled",
      unfulfilled_reason: reason ? String(reason).slice(0, 500) : null,
      driver_id: null,
    });
  });
  const full = await orderRepo.findById(db, updated.id);
  emitOrder(full, "order_status_changed");
  broadcastDrivers();
  await safeNotify(notificationService.notifyOrderStatusChanged(db, full, { actorUid: user.uid }));
  await safeNotify(superAlerts.notifyOrderUnfulfilled(db, full));
  return serializeOrder(full);
}

export {
  quote,
  create,
  listMine,
  getOrder,
  cancel,
  update,
  accept,
  deliver,
  unfulfill,
  validateAndPrice,
  serializeOrder,
  getReputation,
  awardReputation,
  OUT_OF_RANGE_MESSAGE,
};
export default {
  quote,
  create,
  listMine,
  getOrder,
  cancel,
  update,
  accept,
  deliver,
  unfulfill,
  validateAndPrice,
  serializeOrder,
  getReputation,
  awardReputation,
  OUT_OF_RANGE_MESSAGE,
};
