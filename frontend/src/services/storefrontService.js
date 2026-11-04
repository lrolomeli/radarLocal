import { apiClient } from "./apiClient.js";

const withLocation = ({ lat, lng } = {}) => {
  const params = new URLSearchParams();
  if (lat !== undefined && lng !== undefined && lat !== null && lng !== null) {
    params.set("lat", lat);
    params.set("lng", lng);
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
};

export const storefrontService = {
  config: () => apiClient.get("/config"),
  lateNightModal: () => apiClient.get("/config/late-night-modal"),
  directory: ({ lat, lng, search, home } = {}) => {
    const params = new URLSearchParams();
    if (lat !== undefined && lng !== undefined && lat !== null && lng !== null) {
      params.set("lat", lat);
      params.set("lng", lng);
    }
    if (search) params.set("search", search);
    if (home) params.set("home", "1");
    const qs = params.toString();
    return apiClient.get(`/businesses${qs ? `?${qs}` : ""}`);
  },
  featured: (limit = 12) => apiClient.get(`/businesses/featured?limit=${limit}`),
  productStacks: ({ lat, lng } = {}) => apiClient.get(`/businesses/product-stacks${withLocation({ lat, lng })}`),
  searchProducts: ({ search, lat, lng, limit } = {}) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (lat !== undefined && lat !== null && lng !== undefined && lng !== null) {
      params.set("lat", lat);
      params.set("lng", lng);
    }
    if (limit) params.set("limit", limit);
    const qs = params.toString();
    return apiClient.get(`/businesses/products${qs ? `?${qs}` : ""}`);
  },
  mapPins: (opts) => apiClient.get(`/map/businesses${withLocation(opts)}`),
  business: (slug, { lat, lng } = {}) => apiClient.get(`/businesses/${slug}${withLocation({ lat, lng })}`),
};
