import { apiClient } from "./apiClient.js";

const base = (businessId) => `/admin/businesses/${businessId}`;

export const categoryService = {
  list: (businessId) => apiClient.get(`${base(businessId)}/categories`),
  create: (businessId, name) => apiClient.post(`${base(businessId)}/categories`, { name }),
  update: (businessId, id, name) => apiClient.put(`${base(businessId)}/categories/${id}`, { name }),
  remove: (businessId, id) => apiClient.delete(`${base(businessId)}/categories/${id}`),
};
