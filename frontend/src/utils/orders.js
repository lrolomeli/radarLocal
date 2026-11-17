export const ACTIVE_ORDER_STATUSES = [
  "pending",
  "accepted",
  "at_store",
  "ready",
  "on_the_way",
  "out_for_delivery",
  "arrived",
];

export const isActiveOrder = (order) => ACTIVE_ORDER_STATUSES.includes(order?.status);
