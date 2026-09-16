import { apiClient } from "./apiClient.js";

export const catalogService = {
  list: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set("search", params.search);
    if (params.category) qs.set("category", params.category);
    const suffix = qs.toString() ? `?${qs}` : "";
    return apiClient.get(`/_super/catalog${suffix}`);
  },
  categories: () => apiClient.get("/_super/catalog/categories"),
  create: (data) => apiClient.post("/_super/catalog", data),
  update: (id, data) => apiClient.put(`/_super/catalog/${id}`, data),
  remove: (id) => apiClient.delete(`/_super/catalog/${id}`),
};