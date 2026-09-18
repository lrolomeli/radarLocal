import { apiClient } from "./apiClient.js";

export const driverService = {
  me: () => apiClient.get("/driver/me"),
  available: () => apiClient.get("/driver/orders/available"),
  active: () => apiClient.get("/driver/orders/active"),
  history: () => apiClient.get("/driver/orders/history"),
  setAvailability: (payload) => apiClient.put("/driver/availability", payload),
  accept: (id) => apiClient.post(`/driver/orders/${id}/accept`),
  release: (id) => apiClient.post(`/driver/orders/${id}/release`),
  deliver: (id) => apiClient.post(`/driver/orders/${id}/delivered`),
};

export const requestDriver = () => apiClient.post("/profile/become-driver");
