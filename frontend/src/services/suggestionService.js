import { apiClient } from "./apiClient.js";

export const suggestionService = {
  create: (payload) => apiClient.post("/suggestions", payload),
  list: (q) => {
    const term = String(q || "").trim();
    const qs = term ? `?q=${encodeURIComponent(term)}` : "";
    return apiClient.get(`/_super/suggestions${qs}`);
  },
};
