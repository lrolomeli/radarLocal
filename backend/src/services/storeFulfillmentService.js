import { computeDeliveryFee } from "../../helpers/delivery.js";
import { emitOrder, serializeOrder } from "./orderEvents.js";
import notificationService from "./notificationService.js";
import { isBusinessAdmin, loadOrderForUser } from "./orderAccess.js";
import { ConflictError, ForbiddenError } from "../errors/AppError.js";
import settingsRepo from "../repositories/settingsRepository.js";
import orderRepo from "../repositories/orderRepository.js";
import platformFeeService from "./platformFeeService.js";

const AYTENCARGO = "aytencargo";
const STORE = "store";
const PICKUP = "pickup";

const STORE_ORDER_TRANSITIONS = {
  pending: ["accepted", "on_the_way", "delivered"],
  accepted: ["on_the_way", "delivered"],
  on_the_way: ["delivered"],
};

const PICKUP_ORDER_TRANSITIONS = {
  pending: ["accepted", "delivered"],
  accepted: ["delivered"],
};

const isStoreChannel = (value) => value === STORE;
const isPickupChannel = (value) => value === PICKUP;
const isSelfFulfilledChannel = (value) => isStoreChannel(value) || isPickupChannel(value);

const canSelfFulfill = (business) =>
  business?.self_fulfillment_status === "approved";

const effectiveDirectSales = (business) =>
  business?.direct_sales_enabled === true && canSelfFulfill(business);

const effectivePickup = (business) =>
  business?.pickup_enabled === true && canSelfFulfill(business);

const resolveFulfillmentChannel = (requested, existingOrder) => {
  if (existingOrder) return existingOrder.fulfillment_channel || AYTENCARGO;
  if (isStoreChannel(requested)) return STORE;
  if (isPickupChannel(requested)) return PICKUP;
  return AYTENCARGO;
};

const maxDistanceForChannel = (business, channel) => {
  if (!isStoreChannel(channel)) return null;
  const value = business.direct_delivery_max_distance_km;
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

async function resolveChannelPricing(db, business, channel, distanceKm) {
  if (isPickupChannel(channel)) {
    return { commissionRate: 0, deliveryFee: 0 };
  }

  if (isStoreChannel(channel)) {
    const mode = business.direct_delivery_mode === "blocks" ? "blocks" : "fixed";
    const deliveryFee =
      mode === "blocks"
        ? computeDeliveryFee(distanceKm, {
            blockMeters: Number(business.direct_delivery_block_meters) || 100,
            blockPrice: Number(business.direct_delivery_block_price) || 0,
          })
        : Number(business.direct_delivery_fixed_fee) || 0;
    return {
      commissionRate: 0,
      deliveryFee: Math.round(deliveryFee * 100) / 100,
    };
  }

  const commissionRate = await settingsRepo.getCommissionRate(db);
  const [blockMeters, blockPrice] = await Promise.all([
    settingsRepo.getDeliveryBlockMeters(db),
    settingsRepo.getDeliveryBlockPrice(db),
  ]);
  return {
    commissionRate,
    deliveryFee: Math.round(computeDeliveryFee(distanceKm, { blockMeters, blockPrice }) * 100) / 100,
  };
}

async function advanceStoreOrder(db, user, orderId, nextStatus) {
  const { order, isSuper } = await loadOrderForUser(db, user, orderId);
  if (!isSuper && !(await isBusinessAdmin(db, user.uid, order.business_id))) {
    throw new ForbiddenError("No puedes gestionar este pedido", "forbidden");
  }
  if (!isSelfFulfilledChannel(order.fulfillment_channel)) {
    throw new ForbiddenError(
      "Solo puedes gestionar pedidos de venta directa o pickup",
      "order_not_managed_by_business"
    );
  }
  if (["delivered", "cancelled", "unfulfilled"].includes(order.status)) {
    throw new ConflictError("El pedido ya está cerrado", "order_closed");
  }
  const transitions = isPickupChannel(order.fulfillment_channel)
    ? PICKUP_ORDER_TRANSITIONS
    : STORE_ORDER_TRANSITIONS;
  const allowed = transitions[order.status] || [];
  const status = String(nextStatus || "");
  if (!allowed.includes(status)) {
    throw new ConflictError("Transición de pedido inválida", "invalid_order_status");
  }

  const fields = { status };
  if (status === "accepted") fields.accepted_at = new Date();
  if (status === "on_the_way") fields.on_the_way_at = new Date();
  if (status === "delivered") fields.delivered_at = new Date();

  const updated = await orderRepo.updateStatus(db, order.id, fields);
  const full = await orderRepo.findById(db, updated.id);
  if (status === "delivered") {
    await platformFeeService.createChargeOnDelivery(db, full);
  }
  emitOrder(full, "order_status_changed");
  await notificationService.notifyOrderStatusChanged(db, full, { actorUid: user.uid });
  return serializeOrder(full);
}

export {
  AYTENCARGO,
  STORE,
  PICKUP,
  isStoreChannel,
  isPickupChannel,
  isSelfFulfilledChannel,
  canSelfFulfill,
  effectiveDirectSales,
  effectivePickup,
  resolveFulfillmentChannel,
  maxDistanceForChannel,
  resolveChannelPricing,
  advanceStoreOrder,
};
export default {
  AYTENCARGO,
  STORE,
  PICKUP,
  isStoreChannel,
  isPickupChannel,
  isSelfFulfilledChannel,
  canSelfFulfill,
  effectiveDirectSales,
  effectivePickup,
  resolveFulfillmentChannel,
  maxDistanceForChannel,
  resolveChannelPricing,
  advanceStoreOrder,
};
