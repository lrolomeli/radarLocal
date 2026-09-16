import { apiClient } from "./apiClient.js";
import { uploadFile } from "./upload.js";

const base = (businessId) => `/admin/businesses/${businessId}`;

export const adminCatalogService = {
  list: (businessId, { search, category } = {}) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (category) params.set("category", category);
    const qs = params.toString();
    return apiClient.get(`${base(businessId)}/catalog${qs ? `?${qs}` : ""}`);
  },
  categories: (businessId) => apiClient.get(`${base(businessId)}/catalog/categories`),
  aiStatus: (businessId) => apiClient.get(`${base(businessId)}/ai/status`),
  parseCatalog: (businessId, text) =>
    apiClient.post(`${base(businessId)}/ai/parse-catalog`, { text }),
  extractText: (businessId, file) => uploadFile(`${base(businessId)}/ai/extract-text`, file),
};
