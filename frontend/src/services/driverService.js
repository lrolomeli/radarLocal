import { apiClient } from "./apiClient.js";
import { uploadFiles } from "./upload.js";

export const driverService = {
  me: () => apiClient.get("/driver/me"),
  requests: () => apiClient.get("/driver/orders/requests"),
  available: () => apiClient.get("/driver/orders/available"),
  active: () => apiClient.get("/driver/orders/active"),
  history: () => apiClient.get("/driver/orders/history"),
  setAvailability: (payload) => apiClient.put("/driver/availability", payload),
  setZone: (payload) => apiClient.put("/driver/zone", payload),
  accept: (id) => apiClient.post(`/driver/orders/${id}/accept`),
  reject: (id) => apiClient.post(`/driver/orders/${id}/reject`),
  release: (id) => apiClient.post(`/driver/orders/${id}/release`),
  atStore: (id) => apiClient.post(`/driver/orders/${id}/at-store`),
  atStoreBatch: (businessId) => apiClient.post("/driver/orders/at-store-batch", { business_id: businessId }),
  onTheWay: (id) => apiClient.post(`/driver/orders/${id}/on-the-way`),
  arrived: (id) => apiClient.post(`/driver/orders/${id}/arrived`),
  deliver: (id, code) => apiClient.post(`/driver/orders/${id}/delivered`, { code }),
  unfulfill: (id, reason) => apiClient.post(`/driver/orders/${id}/unfulfilled`, { reason }),
  reportFraud: (id, { reason, files }) =>
    uploadFiles(`/driver/orders/${id}/report-fraud`, files, "evidence", { reason }),
  returns: () => apiClient.get("/driver/fraud-reports"),
  completeReturn: (id, code) => apiClient.post(`/driver/fraud-reports/${id}/complete`, { code }),
};

export const requestDriver = (payload = {}) =>
  apiClient.post("/profile/become-driver", payload);
