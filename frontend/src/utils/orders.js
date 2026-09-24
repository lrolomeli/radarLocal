export const ACTIVE_ORDER_STATUSES = ["pending", "accepted", "at_store", "on_the_way", "arrived"];

export const isActiveOrder = (order) => ACTIVE_ORDER_STATUSES.includes(order?.status);
