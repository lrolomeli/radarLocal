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

export const socialService = {
  feed: ({ limit = 20, offset = 0 } = {}) =>
    unwrap(apiClient.get(`/feed${withParams({ limit, offset })}`)),
  businessPosts: (businessId, { limit = 20, offset = 0 } = {}) =>
    unwrap(
      apiClient.get(`/businesses/${businessId}/posts${withParams({ limit, offset })}`)
    ),
  createPost: (payload) => unwrap(apiClient.post("/posts", payload)),
  deletePost: (postId) => unwrap(apiClient.delete(`/posts/${postId}`)),
  likePost: (postId) => unwrap(apiClient.post(`/posts/${postId}/like`, {})),
  comments: (postId) => unwrap(apiClient.get(`/posts/${postId}/comments`)),
  createComment: (postId, body) =>
    unwrap(apiClient.post(`/posts/${postId}/comments`, { body })),
  deleteComment: (commentId) => unwrap(apiClient.delete(`/comments/${commentId}`)),

  reviews: (businessId) =>
    unwrap(apiClient.get(`/businesses/${businessId}/reviews`)),
  createReview: (businessId, payload) =>
    unwrap(apiClient.post(`/businesses/${businessId}/reviews`, payload)),
  updateReview: (reviewId, payload) =>
    unwrap(apiClient.put(`/reviews/${reviewId}`, payload)),
  deleteReview: (reviewId) => unwrap(apiClient.delete(`/reviews/${reviewId}`)),
  voteReview: (reviewId) => unwrap(apiClient.post(`/reviews/${reviewId}/vote`, {})),

  businessSocial: (businessId) =>
    unwrap(apiClient.get(`/businesses/${businessId}/social`)),
  follow: (targetType, targetId) =>
    unwrap(apiClient.post("/follows", { target_type: targetType, target_id: targetId })),
  unfollow: (targetType, targetId) =>
    unwrap(
      apiClient.delete(
        `/follows${withParams({ target_type: targetType, target_id: targetId })}`
      )
    ),
  save: (businessId) => unwrap(apiClient.post("/saved", { business_id: businessId })),
  unsave: (businessId) => unwrap(apiClient.delete(`/saved/${businessId}`)),
  saved: () => unwrap(apiClient.get("/saved")),

  lists: (params = {}) => unwrap(apiClient.get(`/lists${withParams(params)}`)),
  list: (slug) => unwrap(apiClient.get(`/lists/${slug}`)),
  createList: (payload) => unwrap(apiClient.post("/lists", payload)),
  addListItem: (listId, payload) =>
    unwrap(apiClient.post(`/lists/${listId}/items`, payload)),
  removeListItem: (listId, businessId) =>
    unwrap(apiClient.delete(`/lists/${listId}/items/${businessId}`)),

  profile: (uid) => unwrap(apiClient.get(`/profiles/${uid}`)),
  report: (payload) => unwrap(apiClient.post("/reports", payload)),
};
