import { apiClient } from "./apiClient.js";

export const superOfficeService = {
  list: () => apiClient.get("/_super/offices"),
  create: (data) => apiClient.post("/_super/offices", data),
  update: (id, data) => apiClient.put(`/_super/offices/${id}`, data),
  remove: (id) => apiClient.delete(`/_super/offices/${id}`),
};
