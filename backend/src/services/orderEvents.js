import { publish } from "./eventsService.js";

const ACTIVE_DRIVER_STATUSES = ["accepted", "at_store", "on_the_way", "arrived"];

function serializeOrder(
  order,
  { includeDriverPhone = false, includeContacts = false, forceDriverPhone = false } = {}
) {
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
    driver_wait_bonus_points: Number(order.driver_wait_bonus_points) || 0,
    total: Number(order.total),
    commission_amount: Number(order.commission_amount) || 0,
    commission_rate:
      order.commission_rate === null || order.commission_rate === undefined
        ? null
        : Number(order.commission_rate),
    commission_mode: order.commission_mode || "driver_risk",
    risk_fee_rate:
      order.risk_fee_rate === null || order.risk_fee_rate === undefined
        ? null
        : Number(order.risk_fee_rate),
    risk_fee_amount: Number(order.risk_fee_amount) || 0,
    driver_commission_rate:
      order.risk_fee_rate === null || order.risk_fee_rate === undefined
        ? null
        : Number(order.risk_fee_rate),
    driver_commission_amount: Number(order.risk_fee_amount) || 0,
    platform_fee_rate:
      order.platform_fee_rate === null || order.platform_fee_rate === undefined
        ? order.commission_rate === null || order.commission_rate === undefined
          ? null
          : Number(order.commission_rate)
        : Number(order.platform_fee_rate),
    platform_fee_amount:
      order.platform_fee_amount === null || order.platform_fee_amount === undefined
        ? Number(order.commission_amount) || 0
        : Number(order.platform_fee_amount),
    fulfiller_type: order.fulfiller_type || null,
    fulfiller_id: order.fulfiller_id || null,
    business_commission_rate:
      order.business_commission_rate === null || order.business_commission_rate === undefined
        ? null
        : Number(order.business_commission_rate),
    business_commission_amount: Number(order.business_commission_amount) || 0,
    fulfillment_channel: order.fulfillment_channel || "aytencargo",
    discount_amount: Number(order.discount_amount) || 0,
    discount_kind: order.discount_kind || null,
    coupon_redemption_id: order.coupon_redemption_id || null,
    reputation_amount:
      order.reputation_amount === null || order.reputation_amount === undefined
        ? Number(order.subtotal)
        : Number(order.reputation_amount),
    latitude: order.latitude === null ? null : Number(order.latitude),
    longitude: order.longitude === null ? null : Number(order.longitude),
    driver_level: Number(order.driver_level) || 0,
    driver_rating_average:
      order.driver_rating_average === null || order.driver_rating_average === undefined
        ? null
        : Number(order.driver_rating_average),
    driver_rating_count: Number(order.driver_rating_count) || 0,
    order_driver_rating:
      order.order_driver_rating === null || order.order_driver_rating === undefined
        ? null
        : Number(order.order_driver_rating),
    order_driver_rating_comment: order.order_driver_rating_comment || null,
    items: (order.items || []).map((item) => ({
      ...item,
      quantity: Number(item.quantity),
      price: Number(item.price),
      subtotal: Number(item.subtotal),
    })),
  };
  if (
    forceDriverPhone ||
    (includeDriverPhone && ACTIVE_DRIVER_STATUSES.includes(order.status))
  ) {
    data.driver_phone = order.driver_phone;
  } else {
    delete data.driver_phone;
  }
  if (includeContacts) {
    data.client_email = order.client_email || null;
    data.driver_email = order.driver_email || null;
    data.driver_active = order.driver_active;
    data.driver_available = order.driver_available;
  } else {
    delete data.client_email;
    delete data.driver_email;
    delete data.driver_active;
    delete data.driver_available;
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
    fulfillment_channel: order.fulfillment_channel || "aytencargo",
    business_id: order.business_id,
    business_name: order.business_name,
    business_slug: order.business_slug,
    client_first_name: order.client_first_name,
    client_last_name: order.client_last_name,
    client_phone: order.client_phone,
    client_email: order.client_email,
    driver_first_name: order.driver_first_name,
    driver_last_name: order.driver_last_name,
  };
}

const channelsFor = (order) => ["super", `business:${order.business_id}`, `user:${order.user_id}`];

const emitOrder = (order, event) =>
  publish(channelsFor(order), event, { order: serializeOrder(order) });

const broadcastDrivers = () =>
  publish(["drivers"], "orders_changed", { at: new Date().toISOString() });

function driverOrderSummary(order) {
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
    service_amount:
      order.service_amount === null || order.service_amount === undefined
        ? Number(order.delivery_fee) || 0
        : Number(order.service_amount),
    commission_mode: order.commission_mode || "driver_risk",
    risk_fee_rate:
      order.risk_fee_rate === null || order.risk_fee_rate === undefined
        ? null
        : Number(order.risk_fee_rate),
    risk_fee_amount: Number(order.risk_fee_amount) || 0,
    driver_commission_rate:
      order.risk_fee_rate === null || order.risk_fee_rate === undefined
        ? null
        : Number(order.risk_fee_rate),
    driver_commission_amount: Number(order.risk_fee_amount) || 0,
    platform_fee_rate:
      order.platform_fee_rate === null || order.platform_fee_rate === undefined
        ? null
        : Number(order.platform_fee_rate),
    platform_fee_amount: Number(order.platform_fee_amount) || 0,
    total: Number(order.total),
    payment_method: order.payment_method,
    created_at: order.created_at,
  };
}

export {
  serializeOrder,
  serializeOrderSummary,
  emitOrder,
  broadcastDrivers,
  driverOrderSummary,
  channelsFor,
};
export default { serializeOrder, serializeOrderSummary, emitOrder, broadcastDrivers, driverOrderSummary };
