import { apiClient } from "./apiClient.js";

const withQuery = ({ scope, businessId } = {}) => {
  const params = new URLSearchParams();
  if (scope) params.set("scope", scope);
  if (businessId !== undefined && businessId !== null && businessId !== "") {
    params.set("business_id", businessId);
  }
  const query = params.toString();
  return query ? `?${query}` : "";
};

export const chatService = {
  resolveThread: ({ type, referenceId }) =>
    apiClient.post("/chat/threads", { type, reference_id: referenceId }),
  messages: (threadId) => apiClient.get(`/chat/threads/${threadId}/messages`),
  send: (threadId, body) => apiClient.post(`/chat/threads/${threadId}/messages`, { body }),
  markRead: (threadId) => apiClient.post(`/chat/threads/${threadId}/read`),
  inbox: (options = {}) => apiClient.get(`/chat/inbox${withQuery(options)}`),
  unread: (options = {}) => apiClient.get(`/chat/unread${withQuery(options)}`),
};
