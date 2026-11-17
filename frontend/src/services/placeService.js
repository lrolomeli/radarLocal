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

export const placeService = {
  mine: () => unwrap(apiClient.get("/places/mine")),
  pendingNearby: ({ lat, lng, radius = 5 } = {}) =>
    unwrap(apiClient.get(`/places/pending-nearby${withParams({ lat, lng, radius })}`)),
  get: (id) => unwrap(apiClient.get(`/places/${id}`)),
  create: (payload) => unwrap(apiClient.post("/places", payload)),
  confirm: (id, payload) => unwrap(apiClient.post(`/places/${id}/confirm`, payload)),
  explorer: () => unwrap(apiClient.get("/explorer/me")),
  ranks: () => unwrap(apiClient.get("/explorer/ranks")),
};
