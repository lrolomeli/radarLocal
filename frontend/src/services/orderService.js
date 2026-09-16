import { apiClient } from "./apiClient.js";

export const orderService = {
  quote: (payload) => apiClient.post("/orders/quote", payload),
  create: (payload) => apiClient.post("/orders", payload),
  mine: () => apiClient.get("/orders/mine"),
  get: (id) => apiClient.get(`/orders/${id}`),
  modify: (id, payload) => apiClient.put(`/orders/${id}`, payload),
  cancel: (id) => apiClient.post(`/orders/${id}/cancel`),
  superList: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set("status", params.status);
    if (params.business_id) qs.set("business_id", params.business_id);
    const query = qs.toString();
    return apiClient.get(`/_super/orders${query ? `?${query}` : ""}`);
  },
  accept: (id) => apiClient.post(`/_super/orders/${id}/accept`),
  deliver: (id) => apiClient.post(`/_super/orders/${id}/delivered`),
  unfulfill: (id, reason) => apiClient.post(`/_super/orders/${id}/unfulfilled`, { reason }),
  businessOrders: (businessId, params = {}) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set("status", params.status);
    const query = qs.toString();
    return apiClient.get(`/admin/businesses/${businessId}/orders${query ? `?${query}` : ""}`);
  },
  businessUnfulfill: (businessId, id, reason) =>
    apiClient.post(`/admin/businesses/${businessId}/orders/${id}/unfulfilled`, { reason }),
};

export const computeDeliveryFee = (itemsCount, config) => {
  const base = Number(config?.base_delivery_fee) || 0;
  const step = Number(config?.fee_items_step) || 7;
  if (!itemsCount || itemsCount <= 0) return 0;
  return base * Math.max(1, Math.ceil(itemsCount / step));
};
