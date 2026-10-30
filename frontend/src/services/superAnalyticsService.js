import { apiClient } from "./apiClient.js";
import { uploadFile } from "./upload.js";

const qs = (params = {}) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, value);
  }
  const text = search.toString();
  return text ? `?${text}` : "";
};

export const superAnalyticsService = {
  overview: (params) => apiClient.get(`/_super/analytics/overview${qs(params)}`),
  growth: (params) => apiClient.get(`/_super/analytics/growth${qs(params)}`),
  operations: (params) => apiClient.get(`/_super/analytics/operations${qs(params)}`),
  businesses: (params) => apiClient.get(`/_super/analytics/businesses${qs(params)}`),
  valuation: (params) => apiClient.get(`/_super/analytics/valuation${qs(params)}`),
};

export const superExternalSalesService = {
  list: (params) => apiClient.get(`/_super/external-sales${qs(params)}`),
  create: (data) => apiClient.post("/_super/external-sales", data),
  update: (id, data) => apiClient.put(`/_super/external-sales/${id}`, data),
  remove: (id) => apiClient.delete(`/_super/external-sales/${id}`),
  importPreview: (file) =>
    uploadFile("/_super/external-sales/import?dry_run=1", file, "file"),
  importCsv: (file) => uploadFile("/_super/external-sales/import", file, "file"),
};
