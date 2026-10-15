import { apiClient } from "./apiClient.js";

export const superCouponService = {
  list: (search = "") => {
    const qs = search ? `?search=${encodeURIComponent(search)}` : "";
    return apiClient.get(`/_super/coupons${qs}`);
  },
  create: (data) => apiClient.post("/_super/coupons", data),
  update: (id, data) => apiClient.put(`/_super/coupons/${id}`, data),
  remove: (id) => apiClient.delete(`/_super/coupons/${id}`),
};
