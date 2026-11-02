import { apiClient } from "./apiClient.js";
import { uploadFile } from "./upload.js";

export const businessService = {
  createMine: (data) => apiClient.post("/businesses", data),
  list: () => apiClient.get("/_super/businesses"),
  get: (id) => apiClient.get(`/_super/businesses/${id}`),
  create: (data) => apiClient.post("/_super/businesses", data),
  update: (id, data) => apiClient.put(`/_super/businesses/${id}`, data),
  reorderHome: (ids) => apiClient.put("/_super/businesses/home-order", { ids }),
  remove: (id) => apiClient.delete(`/_super/businesses/${id}`),
  setSelfFulfillment: (id, payload) =>
    apiClient.put(`/_super/businesses/${id}/self-fulfillment`, payload),
  getCommission: (id) => apiClient.get(`/_super/businesses/${id}/commission`),
  registerCommissionPayment: (id, payload) =>
    apiClient.post(`/_super/businesses/${id}/commission-payments`, payload),
  uploadLogo: (id, file) => uploadImage(`/_super/businesses/${id}/logo`, file),
  uploadBanner: (id, file) => uploadImage(`/_super/businesses/${id}/banner`, file),
  publicList: () => apiClient.get("/businesses"),
  publicBySlug: (slug) => apiClient.get(`/businesses/${slug}`),
  claim: (slug, payload) => apiClient.post(`/businesses/${slug}/claim`, payload),
  claims: (status) =>
    apiClient.get(`/_super/business-claims${status ? `?status=${encodeURIComponent(status)}` : ""}`),
  reviewClaim: (id, payload) => apiClient.put(`/_super/business-claims/${id}`, payload),
};

export async function uploadBusinessImages(businessId, { logo, banner } = {}) {
  const warnings = [];
  if (logo) {
    try {
      await uploadFile(`/admin/businesses/${businessId}/brand/logo`, logo);
    } catch (err) {
      warnings.push(`logo: ${err.message}`);
    }
  }
  if (banner) {
    try {
      await uploadFile(`/admin/businesses/${businessId}/brand/banner`, banner);
    } catch (err) {
      warnings.push(`banner: ${err.message}`);
    }
  }
  return warnings;
}

async function uploadImage(path, file) {
  const form = new FormData();
  form.append("image", file);
  const token = localStorage.getItem("ecd_token");
  const res = await fetch(`/api${path}`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || "Error al subir la imagen");
  return data;
}