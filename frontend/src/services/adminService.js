import { apiClient } from "./apiClient.js";
import { uploadFile } from "./upload.js";

export const adminService = {
  listBusinesses: () => apiClient.get("/admin/businesses"),
  updateBusiness: (businessId, data) => apiClient.put(`/admin/businesses/${businessId}`, data),
  units: (businessId) => apiClient.get(`/admin/businesses/${businessId}/units`),
  uploadLogo: (businessId, file) =>
    uploadFile(`/admin/businesses/${businessId}/brand/logo`, file),
  uploadBanner: (businessId, file) =>
    uploadFile(`/admin/businesses/${businessId}/brand/banner`, file),
};

export const getBusiness = (businesses, businessId) =>
  businesses?.find((b) => b.id === Number(businessId)) || null;
