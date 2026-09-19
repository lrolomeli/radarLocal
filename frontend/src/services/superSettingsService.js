import { apiClient } from "./apiClient.js";

export const superSettingsService = {
  get: () => apiClient.get("/_super/settings"),
  update: (data) => apiClient.put("/_super/settings", data),
};
