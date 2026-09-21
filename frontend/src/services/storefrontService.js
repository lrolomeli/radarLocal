import { apiClient } from "./apiClient.js";

const withLocation = ({ lat, lng, inRange } = {}) => {
  const params = new URLSearchParams();
  if (lat !== undefined && lng !== undefined && lat !== null && lng !== null) {
    params.set("lat", lat);
    params.set("lng", lng);
  }
  if (inRange) params.set("in_range", "1");
  const qs = params.toString();
  return qs ? `?${qs}` : "";
};

export const storefrontService = {
  config: () => apiClient.get("/config"),
  directory: ({ lat, lng, search, inRange } = {}) => {
    const params = new URLSearchParams();
    if (lat !== undefined && lng !== undefined && lat !== null && lng !== null) {
      params.set("lat", lat);
      params.set("lng", lng);
    }
    if (inRange) params.set("in_range", "1");
    if (search) params.set("search", search);
    const qs = params.toString();
    return apiClient.get(`/businesses${qs ? `?${qs}` : ""}`);
  },
  featured: (limit = 12) => apiClient.get(`/businesses/featured?limit=${limit}`),
  productStacks: ({ lat, lng, inRange } = {}) => apiClient.get(`/businesses/product-stacks${withLocation({ lat, lng, inRange })}`),
  searchProducts: ({ search, lat, lng, inRange, limit } = {}) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (lat !== undefined && lat !== null && lng !== undefined && lng !== null) {
      params.set("lat", lat);
      params.set("lng", lng);
    }
    if (inRange) params.set("in_range", "1");
    if (limit) params.set("limit", limit);
    const qs = params.toString();
    return apiClient.get(`/businesses/products${qs ? `?${qs}` : ""}`);
  },
  mapPins: (opts) => apiClient.get(`/map/businesses${withLocation(opts)}`),
  business: (slug, { lat, lng } = {}) => apiClient.get(`/businesses/${slug}${withLocation({ lat, lng })}`),
};
