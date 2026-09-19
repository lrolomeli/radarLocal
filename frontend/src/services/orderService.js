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

export const computeDeliveryFee = (distanceKm, items, config = {}) => {
  const metersPerPeso = Number(config?.delivery_meters_per_peso) || 25;
  const pesoPerProduct = Number(config?.delivery_peso_per_product) || 1;
  const pesoPerKg = Number(config?.delivery_peso_per_kg) || 2;

  const distanceMeters = Number(distanceKm) * 1000;
  const distanceFee =
    Number.isFinite(distanceMeters) && distanceMeters > 0
      ? Math.ceil(distanceMeters / metersPerPeso)
      : 0;

  const productFee = (items || []).reduce((sum, item) => {
    const quantity = Number(item.quantity) || 0;
    const rate = item.unit_key === "kg" ? pesoPerKg : pesoPerProduct;
    return sum + rate * quantity;
  }, 0);

  return distanceFee + productFee;
};
