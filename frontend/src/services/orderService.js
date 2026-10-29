import { apiClient } from "./apiClient.js";

export const orderService = {
  quote: (payload) => apiClient.post("/orders/quote", payload),
  create: (payload) => apiClient.post("/orders", payload),
  availableDrivers: (params) => {
    const qs = new URLSearchParams();
    if (params.business_id) qs.set("business_id", params.business_id);
    if (params.address_id) qs.set("address_id", params.address_id);
    if (params.subtotal !== undefined && params.subtotal !== null) {
      qs.set("subtotal", params.subtotal);
    }
    return apiClient.get(`/orders/available-drivers?${qs.toString()}`);
  },
  mine: () => apiClient.get("/orders/mine"),
  get: (id) => apiClient.get(`/orders/${id}`),
  modify: (id, payload) => apiClient.put(`/orders/${id}`, payload),
  cancel: (id) => apiClient.post(`/orders/${id}/cancel`),
  rateDriver: (id, payload) => apiClient.post(`/orders/${id}/rating`, payload),
  superList: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.active) qs.set("active", "1");
    if (params.status) qs.set("status", params.status);
    if (params.business_id) qs.set("business_id", params.business_id);
    if (params.q) qs.set("q", params.q);
    if (params.from) qs.set("from", params.from);
    if (params.to) qs.set("to", params.to);
    if (params.limit) qs.set("limit", params.limit);
    if (params.offset) qs.set("offset", params.offset);
    const query = qs.toString();
    return apiClient.get(`/_super/orders${query ? `?${query}` : ""}`);
  },
  superGet: (id) => apiClient.get(`/_super/orders/${id}`),
  accept: (id) => apiClient.post(`/_super/orders/${id}/accept`),
  deliver: (id) => apiClient.post(`/_super/orders/${id}/delivered`),
  unfulfill: (id, reason) => apiClient.post(`/_super/orders/${id}/unfulfilled`, { reason }),
  businessOrders: (businessId, params = {}) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set("status", params.status);
    const query = qs.toString();
    return apiClient.get(`/admin/businesses/${businessId}/orders${query ? `?${query}` : ""}`);
  },
  businessPendingStoreCount: (businessId) =>
    apiClient.get(`/admin/businesses/${businessId}/orders/pending-store-count`),
  businessUnfulfill: (businessId, id, reason) =>
    apiClient.post(`/admin/businesses/${businessId}/orders/${id}/unfulfilled`, { reason }),
  businessAdvanceStatus: (businessId, id, status) =>
    apiClient.post(`/admin/businesses/${businessId}/orders/${id}/status`, { status }),
};
