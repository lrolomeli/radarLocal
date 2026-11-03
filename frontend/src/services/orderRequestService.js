import { apiClient } from "./apiClient.js";

export const orderRequestService = {
  create: (payload) => apiClient.post("/order-requests", payload),
  mine: () => apiClient.get("/order-requests/mine"),

  businessList: (businessId, params = {}) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set("status", params.status);
    const query = qs.toString();
    return apiClient.get(
      `/admin/businesses/${businessId}/order-requests${query ? `?${query}` : ""}`
    );
  },
  businessPendingCount: (businessId) =>
    apiClient.get(`/admin/businesses/${businessId}/order-requests/pending-count`),
  businessUpdateStatus: (businessId, id, payload) =>
    apiClient.post(`/admin/businesses/${businessId}/order-requests/${id}/status`, payload),

  superList: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set("status", params.status);
    if (params.business_id) qs.set("business_id", params.business_id);
    if (params.q) qs.set("q", params.q);
    if (params.limit) qs.set("limit", params.limit);
    if (params.offset) qs.set("offset", params.offset);
    const query = qs.toString();
    return apiClient.get(`/_super/order-requests${query ? `?${query}` : ""}`);
  },
  superPendingCount: () => apiClient.get("/_super/order-requests/pending-count"),
  superUpdateStatus: (id, payload) =>
    apiClient.post(`/_super/order-requests/${id}/status`, payload),
};

export default orderRequestService;
