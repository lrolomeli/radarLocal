import { reputationLevel } from "../../helpers/reputation.js";
import { emitOrder, broadcastDrivers, serializeOrder } from "./orderEvents.js";
import { getReputation } from "./orderReputation.js";
import notificationService from "./notificationService.js";
import superAlerts from "./superAlerts.js";
import driverService from "./driverService.js";
import driverAutoAssignService from "./driverAutoAssignService.js";
import businessCommissionService from "./businessCommissionService.js";
import { isSelfFulfilledChannel } from "./storeFulfillmentService.js";
import { validateAndPrice, listAvailableDrivers, OUT_OF_RANGE_MESSAGE } from "./orderCheckoutService.js";
import couponService from "./couponService.js";
import { isBusinessAdmin, loadOrderForUser, applyStock } from "./orderAccess.js";
import { lockAndAssertNotSuspended } from "./suspension.js";
import { ConflictError, ForbiddenError } from "../errors/AppError.js";
import settingsRepo from "../repositories/settingsRepository.js";
import orderRepo from "../repositories/orderRepository.js";
import userRepo from "../repositories/userRepository.js";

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
    commission_amount: result.commissionAmount,
    commission_rate: result.commissionRate,
    commission_mode: result.commissionMode,
    risk_fee_rate: result.riskFeeRate,
    risk_fee_amount: result.riskFeeAmount,
    business_commission_rate: result.businessCommissionRate,
    business_commission_amount: result.businessCommissionAmount,
    fulfillment_channel: result.fulfillmentChannel,
    driver_id: result.requestedDriverId,
    auto_assign: result.autoAssign === true,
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

async function create(db, tx, user, payload) {
  const offerTimeout = await settingsRepo.getDriverOfferTimeoutMinutes(db);
  const { created, result } = await tx(async (q) => {
    await lockAndAssertNotSuspended(q, user.uid);
    const priced = await validateAndPrice(q, user, payload);
    await applyStock(q, priced.business.id, priced.items, "decrement");
    const offerExpiresAt = priced.requestedDriverId
      ? new Date(Date.now() + offerTimeout * 60 * 1000)
      : null;
    const order = await orderRepo.createOrder(q, {
      user_id: user.uid,
      business_id: priced.business.id,
      address_id: priced.address?.id ?? null,
      items_count: priced.itemsCount,
      subtotal: priced.subtotal,
      delivery_fee: priced.deliveryFee,
      delivery_fee_estimated: priced.deliveryFeeEstimated === true,
      total: priced.total,
      commission_amount: priced.commissionAmount,
      commission_rate: priced.commissionRate,
      commission_mode: priced.commissionMode,
      risk_fee_rate: priced.riskFeeRate,
      risk_fee_amount: priced.riskFeeAmount,
      business_commission_rate: priced.businessCommissionRate,
      business_commission_amount: priced.businessCommissionAmount,
      fulfillment_channel: priced.fulfillmentChannel,
      discount_amount: priced.discountAmount,
      discount_kind: priced.discountKind,
      coupon_redemption_id: priced.couponRedemptionId,
      reputation_amount: priced.reputationAmount,
      requested_driver_id: priced.requestedDriverId,
      driver_offer_expires_at: offerExpiresAt,
      auto_assign: priced.autoAssign === true,
      payment_method: "cash",
    });
    await orderRepo.insertItems(q, order.id, priced.items);
    await couponService.syncOrderDiscount(q, null, priced.couponRedemptionId, order.id);
    if (isSelfFulfilledChannel(priced.fulfillmentChannel)) {
      await businessCommissionService.createCharge(q, {
        businessId: priced.business.id,
        orderId: order.id,
        subtotal: priced.subtotal,
        rate: priced.businessCommissionRate,
        graceDays: priced.businessCommissionGraceDays,
      });
    }
    return { created: order, result: priced };
  });

  let full = await orderRepo.findById(db, created.id);
  emitOrder(full, "order_created");
  if ((full.fulfillment_channel || "aytencargo") === "aytencargo") {
    if (full.requested_driver_id) {
      await driverService.notifyDriverSelected(db, full, full.requested_driver_id);
    } else if (full.auto_assign) {
      const offered = await driverAutoAssignService.offerAutoOrder(db, {
        order: full,
        business: result.business,
        address: result.address,
      });
      if (offered) {
        full = offered;
        emitOrder(full, "order_status_changed");
      } else {
        await safeNotify(superAlerts.notifyNoDriverAvailable(db, full));
      }
    } else {
      await safeNotify(superAlerts.notifyNoDriverAvailable(db, full));
    }
  }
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
    await businessCommissionService.cancelCharge(q, order.id);
    return orderRepo.updateStatus(q, order.id, {
      status: "cancelled",
      driver_id: null,
      requested_driver_id: null,
      driver_offer_expires_at: null,
    });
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
        driver_id: payload.driver_id ?? order.requested_driver_id,
        auto_assign: order.auto_assign === true,
        items: payload.items,
        discount,
      },
      { excludeOrderId: order.id, existingOrder: order }
    );
    await applyStock(q, order.business_id, priced.items, "decrement");
    await orderRepo.deleteItems(q, order.id);
    await orderRepo.insertItems(q, order.id, priced.items);
    if (isSelfFulfilledChannel(priced.fulfillmentChannel)) {
      await businessCommissionService.updateCharge(q, {
        orderId: order.id,
        subtotal: priced.subtotal,
        rate: priced.businessCommissionRate,
        graceDays: priced.businessCommissionGraceDays,
      });
    }
    await orderRepo.updateTotals(q, order.id, {
      items_count: priced.itemsCount,
      subtotal: priced.subtotal,
      delivery_fee: priced.deliveryFee,
      delivery_fee_estimated: priced.deliveryFeeEstimated === true,
      total: priced.total,
      commission_amount: priced.commissionAmount,
      commission_rate: priced.commissionRate,
      commission_mode: priced.commissionMode,
      risk_fee_rate: priced.riskFeeRate,
      risk_fee_amount: priced.riskFeeAmount,
      business_commission_rate: priced.businessCommissionRate,
      business_commission_amount: priced.businessCommissionAmount,
      driver_wait_bonus_points: order.driver_wait_bonus_points,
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
  if ((order.fulfillment_channel || "aytencargo") !== "aytencargo") {
    throw new ForbiddenError(
      "Este pedido lo entrega directamente la tienda",
      "order_not_deliverable_by_driver"
    );
  }
  if (order.status !== "pending" || order.driver_id) {
    throw new ConflictError("Otro repartidor ya tomó este pedido", "order_already_taken");
  }

  const { rows } = await db(
    `UPDATE orders
     SET status = 'accepted', driver_id = $1, accepted_at = now(),
         requested_driver_id = NULL, driver_offer_expires_at = NULL, updated_at = now()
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
  await driverService.awardDeliveryPoints(db, updated, { stars: 5 });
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
    await businessCommissionService.cancelCharge(q, order.id);
    return orderRepo.updateStatus(q, order.id, {
      status: "unfulfilled",
      unfulfilled_reason: reason ? String(reason).slice(0, 500) : null,
      driver_id: null,
      requested_driver_id: null,
      driver_offer_expires_at: null,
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
  listAvailableDrivers,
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
  listAvailableDrivers,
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
