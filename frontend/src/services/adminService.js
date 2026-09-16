import { apiClient } from "./apiClient.js";
import { uploadFile } from "./upload.js";

export const adminService = {
  listBusinesses: () => apiClient.get("/admin/businesses"),
  units: (businessId) => apiClient.get(`/admin/businesses/${businessId}/units`),
  updateBrand: (businessId, data) => apiClient.put(`/admin/businesses/${businessId}/brand`, data),
  uploadLogo: (businessId, file) =>
    uploadFile(`/admin/businesses/${businessId}/brand/logo`, file),
  uploadBanner: (businessId, file) =>
    uploadFile(`/admin/businesses/${businessId}/brand/banner`, file),
};

export const getBusiness = (businesses, businessId) =>
  businesses?.find((b) => b.id === Number(businessId)) || null;
