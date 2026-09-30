import { apiClient } from "./apiClient.js";
import { uploadFile } from "./upload.js";

const base = (businessId) => `/admin/businesses/${businessId}`;

export const groupingService = {
  list: (businessId) => apiClient.get(`${base(businessId)}/groupings`),
  get: (businessId, id) => apiClient.get(`${base(businessId)}/groupings/${id}`),
  create: (businessId, { name, image }) =>
    image
      ? uploadFile(`${base(businessId)}/groupings`, image, "image", { name })
      : apiClient.post(`${base(businessId)}/groupings`, { name }),
  update: (businessId, id, { name, image }) =>
    image
      ? uploadFile(`${base(businessId)}/groupings/${id}`, image, "image", { name }, "PUT")
      : apiClient.put(`${base(businessId)}/groupings/${id}`, { name }),
  remove: (businessId, id) => apiClient.delete(`${base(businessId)}/groupings/${id}`),
  setProducts: (businessId, id, productIds) =>
    apiClient.put(`${base(businessId)}/groupings/${id}/products`, { product_ids: productIds }),
};
