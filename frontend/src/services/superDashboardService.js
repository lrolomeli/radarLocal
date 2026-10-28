import { apiClient } from "./apiClient.js";

export const superDashboardService = {
  get: () => apiClient.get("/_super/dashboard"),
};
