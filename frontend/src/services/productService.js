import { apiClient } from "./apiClient.js";
import { uploadFile } from "./upload.js";

const base = (businessId) => `/admin/businesses/${businessId}`;

export const productService = {
  list: (businessId, { search, categoryId, available } = {}) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (categoryId) params.set("category_id", categoryId);
    if (available) params.set("available", "true");
    const qs = params.toString();
    return apiClient.get(`${base(businessId)}/products${qs ? `?${qs}` : ""}`);
  },
  create: (businessId, data, file) =>
    file
      ? uploadFile(`${base(businessId)}/products`, file, "image", flatten(data))
      : apiClient.post(`${base(businessId)}/products`, data),
  update: (businessId, id, data, file) =>
    file
      ? uploadFile(`${base(businessId)}/products/${id}`, file, "image", flatten(data), "PUT")
      : apiClient.put(`${base(businessId)}/products/${id}`, data),
  remove: (businessId, id) => apiClient.delete(`${base(businessId)}/products/${id}`),
  bulk: (businessId, payload) => apiClient.post(`${base(businessId)}/products/bulk`, payload),
  reorder: (businessId, ids) => apiClient.put(`${base(businessId)}/products/order`, { ids }),
  importFromCatalog: (businessId, items) =>
    apiClient.post(`${base(businessId)}/products/import-from-catalog`, { items }),
  importCsv: (businessId, file) => uploadFile(`${base(businessId)}/products/csv`, file, "file"),
  csvPath: (businessId) => `${base(businessId)}/products/csv`,
};

const flatten = (data) => {
  const out = {};
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;
    if (value === null) {
      out[key] = "";
      continue;
    }
    if (typeof value === "boolean") {
      out[key] = String(value);
      continue;
    }
    out[key] = typeof value === "object" ? JSON.stringify(value) : value;
  }
  return out;
};
