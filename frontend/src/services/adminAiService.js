import { apiClient } from "./apiClient.js";
import { uploadFile } from "./upload.js";

const base = (businessId) => `/admin/businesses/${businessId}`;

export const adminAiService = {
  aiStatus: (businessId) => apiClient.get(`${base(businessId)}/ai/status`),
  parseCatalog: (businessId, text) =>
    apiClient.post(`${base(businessId)}/ai/parse-catalog`, { text }),
  extractText: (businessId, file) => uploadFile(`${base(businessId)}/ai/extract-text`, file),
};
