import { apiClient } from "./apiClient.js";
import { uploadFile, uploadFiles } from "./upload.js";

export const adminService = {
  listBusinesses: (mine = false) =>
    apiClient.get(`/admin/businesses${mine ? "?mine=1" : ""}`),
  updateBusiness: (businessId, data) => apiClient.put(`/admin/businesses/${businessId}`, data),
  requestSelfFulfillment: (businessId) =>
    apiClient.post(`/admin/businesses/${businessId}/self-fulfillment-request`),
  getCommission: (businessId) =>
    apiClient.get(`/admin/businesses/${businessId}/commission`),
  units: (businessId) => apiClient.get(`/admin/businesses/${businessId}/units`),
  requestPublication: (businessId) =>
    apiClient.post(`/admin/businesses/${businessId}/publication-request`),
  cancelBusiness: (businessId) => apiClient.delete(`/admin/businesses/${businessId}`),
  uploadLogo: (businessId, file) =>
    uploadFile(`/admin/businesses/${businessId}/brand/logo`, file),
  uploadBanner: (businessId, file) =>
    uploadFile(`/admin/businesses/${businessId}/brand/banner`, file),
  listMenu: (businessId) => apiClient.get(`/admin/businesses/${businessId}/menu`),
  uploadMenuImages: (businessId, files) =>
    uploadFiles(`/admin/businesses/${businessId}/menu`, files, "images"),
  reorderMenu: (businessId, imageIds) =>
    apiClient.put(`/admin/businesses/${businessId}/menu/order`, { image_ids: imageIds }),
  deleteMenuImage: (businessId, imageId) =>
    apiClient.delete(`/admin/businesses/${businessId}/menu/${imageId}`),
};

export const getBusiness = (businesses, businessId) =>
  businesses?.find((b) => b.id === Number(businessId)) || null;
