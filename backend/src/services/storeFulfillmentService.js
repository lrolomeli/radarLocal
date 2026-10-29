import { computeDeliveryFee } from "../../helpers/delivery.js";
import { emitOrder, serializeOrder } from "./orderEvents.js";
import notificationService from "./notificationService.js";
import { isBusinessAdmin, loadOrderForUser } from "./orderAccess.js";
import { ConflictError, ForbiddenError } from "../errors/AppError.js";
import settingsRepo from "../repositories/settingsRepository.js";
import orderRepo from "../repositories/orderRepository.js";

const AYTENCARGO = "aytencargo";
const STORE = "store";

const STORE_ORDER_TRANSITIONS = {
  pending: ["accepted", "on_the_way", "delivered"],
  accepted: ["on_the_way", "delivered"],
  on_the_way: ["delivered"],
};

const isStoreChannel = (value) => value === STORE;

const resolveFulfillmentChannel = (requested, existingOrder) => {
  if (existingOrder) return existingOrder.fulfillment_channel || AYTENCARGO;
  return isStoreChannel(requested) ? STORE : AYTENCARGO;
};

const maxDistanceForChannel = (business, channel) => {
  if (!isStoreChannel(channel)) return null;
  const value = business.direct_delivery_max_distance_km;
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

async function resolveChannelPricing(db, business, channel, distanceKm) {
  const commissionRate = isStoreChannel(channel)
    ? await settingsRepo.getStoreCommissionRate(db)
    : await settingsRepo.getCommissionRate(db);

  let deliveryFee;
  if (isStoreChannel(channel)) {
    const mode = business.direct_delivery_mode === "blocks" ? "blocks" : "fixed";
    deliveryFee =
      mode === "blocks"
        ? computeDeliveryFee(distanceKm, {
            blockMeters: Number(business.direct_delivery_block_meters) || 100,
            blockPrice: Number(business.direct_delivery_block_price) || 0,
          })
        : Number(business.direct_delivery_fixed_fee) || 0;
  } else {
    const [blockMeters, blockPrice] = await Promise.all([
      settingsRepo.getDeliveryBlockMeters(db),
      settingsRepo.getDeliveryBlockPrice(db),
    ]);
    deliveryFee = computeDeliveryFee(distanceKm, { blockMeters, blockPrice });
  }

  return {
    commissionRate,
    deliveryFee: Math.round(deliveryFee * 100) / 100,
  };
}

async function advanceStoreOrder(db, user, orderId, nextStatus) {
  const { order, isSuper } = await loadOrderForUser(db, user, orderId);
  if (!isSuper && !(await isBusinessAdmin(db, user.uid, order.business_id))) {
    throw new ForbiddenError("No puedes gestionar este pedido", "forbidden");
  }
  if (!isStoreChannel(order.fulfillment_channel)) {
    throw new ForbiddenError(
      "Solo puedes gestionar pedidos de venta directa",
      "order_not_managed_by_business"
    );
  }
  if (["delivered", "cancelled", "unfulfilled"].includes(order.status)) {
    throw new ConflictError("El pedido ya está cerrado", "order_closed");
  }
  const allowed = STORE_ORDER_TRANSITIONS[order.status] || [];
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
  emitOrder(full, "order_status_changed");
  await notificationService.notifyOrderStatusChanged(db, full, { actorUid: user.uid });
  return serializeOrder(full);
}

export {
  AYTENCARGO,
  STORE,
  isStoreChannel,
  resolveFulfillmentChannel,
  maxDistanceForChannel,
  resolveChannelPricing,
  advanceStoreOrder,
};
export default {
  AYTENCARGO,
  STORE,
  isStoreChannel,
  resolveFulfillmentChannel,
  maxDistanceForChannel,
  resolveChannelPricing,
  advanceStoreOrder,
};
