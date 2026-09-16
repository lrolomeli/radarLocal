import { apiClient } from "./apiClient.js";

export const orderService = {
  quote: (payload) => apiClient.post("/orders/quote", payload),
  create: (payload) => apiClient.post("/orders", payload),
};

export const computeDeliveryFee = (itemsCount, config) => {
  const base = Number(config?.base_delivery_fee) || 0;
  const step = Number(config?.fee_items_step) || 7;
  if (!itemsCount || itemsCount <= 0) return 0;
  return base * Math.max(1, Math.ceil(itemsCount / step));
};
