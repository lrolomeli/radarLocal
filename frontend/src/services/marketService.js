import { apiClient } from "./apiClient.js";

const withParams = (params = {}) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  });
  const qs = search.toString();
  return qs ? `?${qs}` : "";
};

const unwrap = (request) => request.then((response) => response?.data);

export const marketService = {
  categories: () => unwrap(apiClient.get("/market/categories")),
  feed: ({ limit = 20, offset = 0 } = {}) =>
    unwrap(apiClient.get(`/market/purchases${withParams({ limit, offset })}`)),
  mine: ({ limit = 50, offset = 0 } = {}) =>
    unwrap(apiClient.get(`/market/purchases/me${withParams({ limit, offset })}`)),
  create: (payload) => unwrap(apiClient.post("/market/purchases", payload)),
  report: (id, reason) => unwrap(apiClient.post(`/market/purchases/${id}/report`, { reason })),
  searchBusinesses: (q = "") =>
    unwrap(apiClient.get(`/market/businesses${withParams({ q })}`)),
  business: (id) => unwrap(apiClient.get(`/market/businesses/${id}`)),
  businessStats: (id) => unwrap(apiClient.get(`/market/businesses/${id}/stats`)),
  businessPurchases: (id, { limit = 20, offset = 0 } = {}) =>
    unwrap(apiClient.get(`/market/businesses/${id}/purchases${withParams({ limit, offset })}`)),
  suggest: (q = "") =>
    unwrap(apiClient.get(`/market/products/suggest${withParams({ q })}`)),
};
