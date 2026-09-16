import { apiClient } from "./apiClient.js";

export const unitService = {
  list: () => apiClient.get("/_super/units"),
  create: (data) => apiClient.post("/_super/units", data),
  update: (id, data) => apiClient.put(`/_super/units/${id}`, data),
  remove: (id) => apiClient.delete(`/_super/units/${id}`),
  reset: () => apiClient.post("/_super/units/reset"),
};