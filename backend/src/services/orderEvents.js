import { publish } from "./eventsService.js";

function serializeOrder(order, { includeContacts = false } = {}) {
  if (!order) return null;
  const data = {
    ...order,
    subtotal: Number(order.subtotal),
    delivery_fee: Number(order.delivery_fee),
    delivery_fee_estimated: order.delivery_fee_estimated === true,
    service_amount:
      order.service_amount === null || order.service_amount === undefined
        ? Number(order.delivery_fee) || 0
        : Number(order.service_amount),
    total: Number(order.total),
    commission_amount: Number(order.commission_amount) || 0,
    commission_rate:
      order.commission_rate === null || order.commission_rate === undefined
        ? null
        : Number(order.commission_rate),
    risk_fee_rate:
      order.risk_fee_rate === null || order.risk_fee_rate === undefined
        ? null
        : Number(order.risk_fee_rate),
    risk_fee_amount: Number(order.risk_fee_amount) || 0,
    platform_fee_rate:
      order.platform_fee_rate === null || order.platform_fee_rate === undefined
        ? null
        : Number(order.platform_fee_rate),
    platform_fee_amount: Number(order.platform_fee_amount) || 0,
    fulfiller_type: order.fulfiller_type || null,
    fulfiller_id: order.fulfiller_id || null,
    business_commission_rate:
      order.business_commission_rate === null || order.business_commission_rate === undefined
        ? null
        : Number(order.business_commission_rate),
    business_commission_amount: Number(order.business_commission_amount) || 0,
    reputation_amount:
      order.reputation_amount === null || order.reputation_amount === undefined
        ? Number(order.subtotal)
        : Number(order.reputation_amount),
    fulfillment_channel: order.fulfillment_channel || "pickup",
    discount_amount: Number(order.discount_amount) || 0,
    discount_kind: order.discount_kind || null,
    coupon_redemption_id: order.coupon_redemption_id || null,
    latitude: order.latitude === null ? null : Number(order.latitude),
    longitude: order.longitude === null ? null : Number(order.longitude),
    items: (order.items || []).map((item) => ({
      ...item,
      quantity: Number(item.quantity),
      price: Number(item.price),
      subtotal: Number(item.subtotal),
    })),
  };
  if (includeContacts) {
    data.client_email = order.client_email || null;
  } else {
    delete data.client_email;
  }
  return data;
}

function serializeOrderSummary(order) {
  if (!order) return null;
  return {
    id: order.id,
    order_number: order.order_number,
    status: order.status,
    created_at: order.created_at,
    items_count: Number(order.items_count) || 0,
    total: Number(order.total),
    payment_method: order.payment_method,
    fulfillment_channel: order.fulfillment_channel || "pickup",
    business_id: order.business_id,
    business_name: order.business_name,
    business_slug: order.business_slug,
    client_first_name: order.client_first_name,
    client_last_name: order.client_last_name,
    client_phone: order.client_phone,
    client_email: order.client_email,
  };
}

const channelsFor = (order) => ["super", `business:${order.business_id}`, `user:${order.user_id}`];

const emitOrder = (order, event) =>
  publish(channelsFor(order), event, { order: serializeOrder(order) });

export {
  serializeOrder,
  serializeOrderSummary,
  emitOrder,
  channelsFor,
};
export default { serializeOrder, serializeOrderSummary, emitOrder };
