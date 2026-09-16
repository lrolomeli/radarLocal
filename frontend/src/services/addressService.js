import { apiClient } from "./apiClient.js";
import { geocodeAddress } from "../utils/geocoding.js";
import { lookupCp } from "../utils/postalCode.js";

export const addressService = {
  lookupCp: (cp) => lookupCp(cp),
  geocode: (query, limit = 1) => geocodeAddress(query, limit),
  list: () => apiClient.get("/profile/addresses"),
  get: (id) => apiClient.get(`/profile/addresses/${id}`),
  create: (data) => apiClient.post("/profile/addresses", data),
  update: (id, data) => apiClient.put(`/profile/addresses/${id}`, data),
  setActive: (id) => apiClient.put(`/profile/addresses/${id}/active`),
  remove: (id) => apiClient.delete(`/profile/addresses/${id}`),
};