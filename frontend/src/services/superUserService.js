import { apiClient } from "./apiClient.js";

export const superUserService = {
  list: (search) =>
    apiClient.get(`/_super/users${search ? `?search=${encodeURIComponent(search)}` : ""}`),
  get: (uid) => apiClient.get(`/_super/users/${uid}`),
  promote: (uid, { business_id }) =>
    apiClient.post(`/_super/users/${uid}/promote`, { business_id }),
  assignBusiness: (uid, { business_id }) =>
    apiClient.post(`/_super/users/${uid}/businesses`, { business_id }),
  removeBusiness: (uid, { business_id }) =>
    apiClient.post(`/_super/users/${uid}/businesses`, { business_id, action: "remove" }),
  makeDriver: (uid, payload) => apiClient.post(`/_super/users/${uid}/make-driver`, payload),
  setDriverLevel: (uid, { level }) =>
    apiClient.post(`/_super/users/${uid}/driver-level`, { level }),
  dismissDriverRequest: (uid) =>
    apiClient.post(`/_super/users/${uid}/driver-request`, { action: "dismiss" }),
  setSuspension: (uid, { suspended, reason, permanent, until }) =>
    apiClient.post(`/_super/users/${uid}/suspension`, {
      suspended,
      reason,
      permanent,
      until,
    }),
  remove: (uid) => apiClient.post(`/_super/users/${uid}/delete`),
  resetSecondFactor: (uid) => apiClient.post(`/_super/users/${uid}/reset-second-factor`),
  getDriverCommission: (uid) => apiClient.get(`/_super/users/${uid}/commission`),
  registerDriverCommissionPayment: (uid, payload) =>
    apiClient.post(`/_super/users/${uid}/commission-payments`, payload),
};
