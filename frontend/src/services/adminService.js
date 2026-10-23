import { apiClient } from "./apiClient.js";
import { uploadFile } from "./upload.js";

export const adminService = {
  listBusinesses: (mine = false) =>
    apiClient.get(`/admin/businesses${mine ? "?mine=1" : ""}`),
  updateBusiness: (businessId, data) => apiClient.put(`/admin/businesses/${businessId}`, data),
  units: (businessId) => apiClient.get(`/admin/businesses/${businessId}/units`),
  requestPublication: (businessId) =>
    apiClient.post(`/admin/businesses/${businessId}/publication-request`),
  cancelBusiness: (businessId) => apiClient.delete(`/admin/businesses/${businessId}`),
  uploadLogo: (businessId, file) =>
    uploadFile(`/admin/businesses/${businessId}/brand/logo`, file),
  uploadBanner: (businessId, file) =>
    uploadFile(`/admin/businesses/${businessId}/brand/banner`, file),
};

export const getBusiness = (businesses, businessId) =>
  businesses?.find((b) => b.id === Number(businessId)) || null;
