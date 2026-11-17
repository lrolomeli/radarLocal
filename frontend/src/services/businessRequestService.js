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

export const businessRequestService = {
  create: (payload) => unwrap(apiClient.post("/business-requests", payload)),
  mine: () => unwrap(apiClient.get("/business-requests/mine")),
  inviteStatus: (token) => unwrap(apiClient.get(`/invites/${token}`)),

  admin: {
    list: (params = {}) =>
      unwrap(apiClient.get(`/_super/business-requests${withParams(params)}`)),
    update: (id, payload) =>
      unwrap(apiClient.put(`/_super/business-requests/${id}`, payload)),
    invites: () => unwrap(apiClient.get("/_super/invites")),
    createInvite: (payload) => unwrap(apiClient.post("/_super/invites", payload)),
    revokeInvite: (id) => unwrap(apiClient.delete(`/_super/invites/${id}`)),
  },
};
