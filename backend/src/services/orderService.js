import { emitOrder, serializeOrder } from "./orderEvents.js";
import notificationService from "./notificationService.js";
import superAlerts from "./superAlerts.js";
import { validateAndPrice, OUT_OF_RANGE_MESSAGE } from "./orderCheckoutService.js";
import couponService from "./couponService.js";
import { isBusinessAdmin, loadOrderForUser, applyStock } from "./orderAccess.js";
import { lockAndAssertNotSuspended } from "./suspension.js";
import { ConflictError, ForbiddenError } from "../errors/AppError.js";
import orderRepo from "../repositories/orderRepository.js";

const safeNotify = (promise) =>
  promise.catch((err) => console.error(`[notify] ${err.message}`));

async function quote(db, user, payload) {
  const result = await validateAndPrice(db, user, payload);
  return {
    business: {
      id: result.business.id,
      slug: result.business.slug,
      name: result.business.name,
      logo: result.business.logo,
    },
    address_id: result.address?.id ?? null,
    distance_km: result.distanceKm,
    items_count: result.itemsCount,
    subtotal: result.subtotal,
    service_amount: result.serviceAmount,
    commission_amount: 0,
    commission_rate: 0,
    commission_mode: null,
    risk_fee_rate: null,
    risk_fee_amount: 0,
    driver_commission_rate: null,
    driver_commission_amount: 0,
    platform_fee_rate: 0,
    platform_fee_amount: 0,
    fulfiller_type: result.fulfillerType,
    fulfiller_id: result.fulfillerId,
    business_commission_rate: null,
    business_commission_amount: 0,
    fulfillment_channel: result.fulfillmentChannel,
    driver_id: null,
    auto_assign: false,
    delivery_fee: result.deliveryFee,
    delivery_fee_estimated: result.deliveryFeeEstimated === true,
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
    reputation_exempt: false,
    reputation: {
      points: 0,
      level: 0,
      limit: null,
      outstanding: 0,
      available: null,
    },
  };
}

async function create(db, tx, user, payload) {
  const { created, result } = await tx(async (q) => {
    await lockAndAssertNotSuspended(q, user.uid);
    const priced = await validateAndPrice(q, user, payload);
    await applyStock(q, priced.business.id, priced.items, "decrement");
    const order = await orderRepo.createOrder(q, {
      user_id: user.uid,
      business_id: priced.business.id,
      address_id: priced.address?.id ?? null,
      items_count: priced.itemsCount,
      subtotal: priced.subtotal,
      delivery_fee: priced.deliveryFee,
      delivery_fee_estimated: priced.deliveryFeeEstimated === true,
      service_amount: priced.serviceAmount,
      total: priced.total,
      commission_amount: 0,
      commission_rate: 0,
      commission_mode: null,
      risk_fee_rate: null,
      risk_fee_amount: 0,
      platform_fee_rate: 0,
      platform_fee_amount: 0,
      fulfiller_type: priced.fulfillerType,
      fulfiller_id: priced.fulfillerId,
      business_commission_rate: null,
      business_commission_amount: 0,
      fulfillment_channel: priced.fulfillmentChannel,
      discount_amount: priced.discountAmount,
      discount_kind: priced.discountKind,
      coupon_redemption_id: priced.couponRedemptionId,
      reputation_amount: priced.reputationAmount,
      requested_driver_id: null,
      driver_offer_expires_at: null,
      auto_assign: false,
      payment_method: "cash",
    });
    await orderRepo.insertItems(q, order.id, priced.items);
    await couponService.syncOrderDiscount(q, null, priced.couponRedemptionId, order.id);
    return { created: order, result: priced };
  });

  const full = await orderRepo.findById(db, created.id);
  emitOrder(full, "order_created");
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
  return rows.map((order) => serializeOrder(order));
}

async function getOrder(db, user, orderId) {
  const { order, isSuper } = await loadOrderForUser(db, user, orderId);
  return serializeOrder(order, { includeContacts: isSuper });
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
    return orderRepo.updateStatus(q, order.id, { status: "cancelled" });
  });
  const full = await orderRepo.findById(db, updated.id);
  emitOrder(full, "order_status_changed");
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
      delivery_fee_estimated: priced.deliveryFeeEstimated === true,
      service_amount: priced.serviceAmount,
      total: priced.total,
      commission_amount: 0,
      commission_rate: 0,
      commission_mode: null,
      risk_fee_rate: null,
      risk_fee_amount: 0,
      platform_fee_rate: 0,
      platform_fee_amount: 0,
      fulfiller_type: priced.fulfillerType,
      fulfiller_id: priced.fulfillerId,
      business_commission_rate: null,
      business_commission_amount: 0,
      driver_wait_bonus_points: 0,
      discount_amount: priced.discountAmount,
      discount_kind: priced.discountKind,
      coupon_redemption_id: priced.couponRedemptionId,
      reputation_amount: priced.reputationAmount,
      address_id: priced.address?.id ?? null,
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
  if (order.status !== "pending") {
    throw new ConflictError("El pedido ya fue atendido", "order_already_taken");
  }

  await orderRepo.updateStatus(db, order.id, {
    status: "accepted",
    accepted_at: new Date(),
  });

  const full = await orderRepo.findById(db, order.id);
  emitOrder(full, "order_status_changed");
  return serializeOrder(full);
}

async function deliver(db, user, orderId) {
  const { order } = await loadOrderForUser(db, user, orderId);
  if (!["accepted", "out_for_delivery", "on_the_way"].includes(order.status)) {
    throw new ConflictError("El pedido no está en reparto", "order_not_accepted");
  }

  const updated = await orderRepo.updateStatus(db, order.id, {
    status: "delivered",
    delivered_at: new Date(),
  });
  await couponService.grantLoyalty(db, updated.user_id);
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
    });
  });
  const full = await orderRepo.findById(db, updated.id);
  emitOrder(full, "order_status_changed");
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
  OUT_OF_RANGE_MESSAGE,
};
