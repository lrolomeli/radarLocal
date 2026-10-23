import { apiClient } from "./apiClient.js";

export const superUserService = {
  list: (search) =>
    apiClient.get(`/_super/users${search ? `?search=${encodeURIComponent(search)}` : ""}`),
  get: (uid) => apiClient.get(`/_super/users/${uid}`),
  promote: (uid, { business_id, totp }) =>
    apiClient.post(`/_super/users/${uid}/promote`, { business_id, totp }),
  assignBusiness: (uid, { business_id, totp }) =>
    apiClient.post(`/_super/users/${uid}/businesses`, { business_id, totp }),
  removeBusiness: (uid, { business_id, totp }) =>
    apiClient.post(`/_super/users/${uid}/businesses`, { business_id, action: "remove", totp }),
  makeDriver: (uid, payload) => apiClient.post(`/_super/users/${uid}/make-driver`, payload),
  setDriverLevel: (uid, { level, totp }) =>
    apiClient.post(`/_super/users/${uid}/driver-level`, { level, totp }),
  dismissDriverRequest: (uid) =>
    apiClient.post(`/_super/users/${uid}/driver-request`, { action: "dismiss" }),
  setSuspension: (uid, { suspended, reason, permanent, until, totp }) =>
    apiClient.post(`/_super/users/${uid}/suspension`, {
      suspended,
      reason,
      permanent,
      until,
      totp,
    }),
  remove: (uid, { totp }) => apiClient.post(`/_super/users/${uid}/delete`, { totp }),
};

export const totpService = {
  status: () => apiClient.get("/_super/totp/status"),
  setup: () => apiClient.post("/_super/totp/setup"),
  verify: (totp) => apiClient.post("/_super/totp/verify", { totp }),
  disable: (totp) => apiClient.post("/_super/totp/disable", { totp }),
};
