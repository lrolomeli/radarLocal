/* eslint-disable max-lines */
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../errors/AppError.js";
import { isBusinessAdmin } from "./orderAccess.js";
import explorerService from "./explorerService.js";
import socialRepository from "../repositories/socialRepository.js";

const MAX_PHOTOS = 4;

const pagination = (params = {}, { defaultLimit = 20, maxLimit = 50 } = {}) => {
  const limit = Math.min(Math.max(Number(params.limit) || defaultLimit, 1), maxLimit);
  const offset = Math.max(Number(params.offset) || 0, 0);
  return { limit, offset };
};

const slugify = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);

async function isSuperAdmin(query, userId) {
  if (!userId) return false;
  const { rows } = await query("SELECT is_super_admin FROM users WHERE uid = $1", [userId]);
  return rows[0]?.is_super_admin === true;
}

async function assertBusinessPublic(query, businessId) {
  const business = await socialRepository.findPublicBusiness(query, businessId);
  if (!business) throw new NotFoundError("Negocio no encontrado", "business_not_found");
  return business;
}

async function assertCanManageBusiness(query, userId, businessId) {
  if (await isSuperAdmin(query, userId)) return;
  if (!(await isBusinessAdmin(query, userId, businessId))) {
    throw new ForbiddenError("No puedes gestionar este negocio", "forbidden");
  }
}

function parsePhotos(value, field = "photos") {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    throw new ValidationError(`${field} debe ser una lista`, "invalid_media");
  }
  const photos = value
    .filter((item) => typeof item === "string" && item.trim())
    .map((item) => item.trim().slice(0, 500))
    .slice(0, MAX_PHOTOS);
  return photos;
}

function validateReviewPayload(payload = {}) {
  const rating = Number(payload.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ValidationError("La calificación debe ser de 1 a 5", "invalid_rating");
  }
  const body = String(payload.body || "").trim();
  if (body.length < 10) {
    throw new ValidationError("Escribe una reseña de al menos 10 caracteres", "invalid_review");
  }
  if (body.length > 1000) {
    throw new ValidationError("La reseña no puede exceder 1000 caracteres", "invalid_review");
  }
  return { rating, body, photos: parsePhotos(payload.photos) };
}

function validatePostPayload(payload = {}) {
  const body = String(payload.body || "").trim();
  if (!body) throw new ValidationError("Escribe algo para publicar", "invalid_post");
  if (body.length > 2000) {
    throw new ValidationError("La publicación no puede exceder 2000 caracteres", "invalid_post");
  }
  return { body, media: parsePhotos(payload.media, "media") };
}

function validateCommentPayload(payload = {}) {
  const body = String(payload.body || "").trim();
  if (!body) throw new ValidationError("Escribe un comentario", "invalid_comment");
  if (body.length > 500) {
    throw new ValidationError("El comentario no puede exceder 500 caracteres", "invalid_comment");
  }
  return body;
}

async function awardReviewXp(query, { reviewId, userId, photos }) {
  try {
    const points = 15 + (photos.length ? 10 : 0);
    await explorerService.awardXp(query, {
      userId,
      eventKey: `review:${reviewId}`,
      eventType: "review",
      points,
      refType: "review",
      refId: String(reviewId),
    });
  } catch (error) {
    console.error(`[social:xp] ${error.message}`);
  }
}

async function listReviews(query, businessId, viewerId, params = {}) {
  const business = await assertBusinessPublic(query, businessId);
  const { limit, offset } = pagination(params);
  const rows = await socialRepository.listReviews(query, {
    businessId: business.id,
    viewerId,
    limit,
    offset,
  });
  return rows.map((row) => socialRepository.serializeReview(row, viewerId));
}

async function createReview(query, userId, businessId, payload = {}) {
  const business = await assertBusinessPublic(query, businessId);
  const { rating, body, photos } = validateReviewPayload(payload);

  const existing = await query(
    "SELECT id FROM reviews WHERE business_id = $1 AND user_id = $2 LIMIT 1",
    [business.id, userId]
  );
  if (existing.rows.length) {
    throw new ConflictError("Ya reseñaste este negocio. Edita tu reseña.", "review_exists");
  }

  const verifiedPurchase = await socialRepository.hasDeliveredOrder(query, userId, business.id);
  const created = await socialRepository.createReview(query, {
    businessId: business.id,
    userId,
    rating,
    body,
    photos,
    verifiedPurchase,
  });
  await socialRepository.recomputeBusinessRating(query, business.id);
  await awardReviewXp(query, { reviewId: created.id, userId, photos });

  const row = await socialRepository.findReview(query, created.id, userId);
  return socialRepository.serializeReview(row, userId);
}

async function updateReview(query, userId, reviewId, payload = {}) {
  const row = await socialRepository.findReview(query, reviewId, userId);
  if (!row) throw new NotFoundError("Reseña no encontrada", "review_not_found");
  const superAdmin = await isSuperAdmin(query, userId);
  if (row.user_id !== userId && !superAdmin) {
    throw new ForbiddenError("No puedes editar esta reseña", "forbidden");
  }

  const { rating, body, photos } = validateReviewPayload(payload);
  const verifiedPurchase = await socialRepository.hasDeliveredOrder(
    query,
    row.user_id,
    row.business_id
  );
  await socialRepository.updateReview(query, row.id, {
    rating,
    body,
    photos,
    verifiedPurchase,
  });
  await socialRepository.recomputeBusinessRating(query, row.business_id);

  const updated = await socialRepository.findReview(query, row.id, userId);
  return socialRepository.serializeReview(updated, userId);
}

async function deleteReview(query, userId, reviewId) {
  const row = await socialRepository.findReview(query, reviewId, userId);
  if (!row) throw new NotFoundError("Reseña no encontrada", "review_not_found");
  const superAdmin = await isSuperAdmin(query, userId);
  if (row.user_id !== userId && !superAdmin) {
    throw new ForbiddenError("No puedes eliminar esta reseña", "forbidden");
  }
  const deleted = await socialRepository.deleteReview(query, row.id);
  if (deleted) await socialRepository.recomputeBusinessRating(query, deleted.business_id);
  return { ok: true };
}

async function voteReview(query, userId, reviewId) {
  const row = await socialRepository.findReview(query, reviewId, userId);
  if (!row) throw new NotFoundError("Reseña no encontrada", "review_not_found");
  if (row.user_id === userId) {
    throw new ValidationError("No puedes votar tu propia reseña", "self_vote");
  }

  const result = await socialRepository.toggleReviewVote(query, row.id, userId);
  if (result.helpful) {
    try {
      const monthly = await query(
        `SELECT COUNT(*)::int AS count
         FROM explorer_events
         WHERE user_id = $1
           AND event_type = 'review_helpful'
           AND created_at >= date_trunc('month', now())`,
        [row.user_id]
      );
      if (monthly.rows[0].count < 20) {
        await explorerService.awardXp(query, {
          userId: row.user_id,
          eventKey: `review:${row.id}:helpful:${userId}`,
          eventType: "review_helpful",
          points: 2,
          refType: "review",
          refId: String(row.id),
        });
      }
    } catch (error) {
      console.error(`[social:xp] ${error.message}`);
    }
  }

  return { helpful: result.helpful, helpful_count: result.count };
}

async function listFeed(query, viewerId, params = {}) {
  const { limit, offset } = pagination(params);
  const rows = await socialRepository.listPosts(query, {
    viewerId,
    limit,
    offset,
  });
  return rows.map((row) => socialRepository.serializePost(row, viewerId));
}

async function listBusinessPosts(query, businessId, viewerId, params = {}) {
  const business = await assertBusinessPublic(query, businessId);
  const { limit, offset } = pagination(params);
  const rows = await socialRepository.listPosts(query, {
    viewerId,
    businessId: business.id,
    limit,
    offset,
  });
  return rows.map((row) => socialRepository.serializePost(row, viewerId));
}

async function listUserPosts(query, userId, viewerId, params = {}) {
  const { limit, offset } = pagination(params);
  const rows = await socialRepository.listPosts(query, {
    viewerId,
    authorId: userId,
    limit,
    offset,
  });
  return rows.map((row) => socialRepository.serializePost(row, viewerId));
}

async function createPost(query, userId, payload = {}) {
  const { body, media } = validatePostPayload(payload);
  let businessId = null;
  if (payload.business_id !== undefined && payload.business_id !== null && payload.business_id !== "") {
    businessId = Number(payload.business_id);
    if (!Number.isInteger(businessId) || businessId <= 0) {
      throw new ValidationError("Negocio inválido", "invalid_business");
    }
    await assertBusinessPublic(query, businessId);
    await assertCanManageBusiness(query, userId, businessId);
  }

  const created = await socialRepository.createPost(query, {
    authorId: userId,
    businessId,
    body,
    media,
  });
  const row = await socialRepository.findPost(query, created.id, userId);
  return socialRepository.serializePost(row, userId);
}

async function deletePost(query, userId, postId) {
  const row = await socialRepository.findPost(query, postId, userId);
  if (!row) throw new NotFoundError("Publicación no encontrada", "post_not_found");
  const superAdmin = await isSuperAdmin(query, userId);
  if (row.author_uid !== userId && !superAdmin) {
    throw new ForbiddenError("No puedes eliminar esta publicación", "forbidden");
  }
  await socialRepository.deletePost(query, row.id);
  return { ok: true };
}

async function toggleLike(query, userId, postId) {
  const row = await socialRepository.findPost(query, postId, userId);
  if (!row) throw new NotFoundError("Publicación no encontrada", "post_not_found");
  return socialRepository.togglePostLike(query, row.id, userId);
}

async function listComments(query, postId, viewerId) {
  const row = await socialRepository.findPost(query, postId, viewerId);
  if (!row) throw new NotFoundError("Publicación no encontrada", "post_not_found");
  const rows = await socialRepository.listComments(query, row.id);
  return rows.map((item) => socialRepository.serializeComment(item, viewerId));
}

async function createComment(query, userId, postId, payload = {}) {
  const row = await socialRepository.findPost(query, postId, userId);
  if (!row) throw new NotFoundError("Publicación no encontrada", "post_not_found");
  const body = validateCommentPayload(payload);
  const created = await socialRepository.createComment(query, {
    postId: row.id,
    userId,
    body,
  });
  return socialRepository.serializeComment(created, userId);
}

async function deleteComment(query, userId, commentId) {
  const { rows } = await query(
    "SELECT id, user_id FROM post_comments WHERE id = $1 LIMIT 1",
    [commentId]
  );
  if (!rows.length) throw new NotFoundError("Comentario no encontrado", "comment_not_found");
  const superAdmin = await isSuperAdmin(query, userId);
  if (rows[0].user_id !== userId && !superAdmin) {
    throw new ForbiddenError("No puedes eliminar este comentario", "forbidden");
  }
  await socialRepository.deleteComment(query, commentId);
  return { ok: true };
}

async function follow(query, userId, payload = {}) {
  const targetType = payload.target_type;
  if (!["business", "user"].includes(targetType)) {
    throw new ValidationError("Tipo de objetivo inválido", "invalid_target_type");
  }
  const targetId = targetType === "business" ? Number(payload.target_id) : String(payload.target_id || "");
  if (!targetId) throw new ValidationError("Objetivo inválido", "invalid_target");

  if (targetType === "business") {
    await assertBusinessPublic(query, targetId);
  } else {
    if (targetId === userId) {
      throw new ValidationError("No puedes seguirte a ti mismo", "self_follow");
    }
    const { rows } = await query("SELECT uid FROM users WHERE uid = $1", [targetId]);
    if (!rows.length) throw new NotFoundError("Usuario no encontrado", "user_not_found");
  }

  await socialRepository.follow(query, { followerId: userId, targetType, targetId });
  return { following: true };
}

async function unfollow(query, userId, payload = {}) {
  const targetType = payload.target_type;
  if (!["business", "user"].includes(targetType)) {
    throw new ValidationError("Tipo de objetivo inválido", "invalid_target_type");
  }
  const targetId = targetType === "business" ? Number(payload.target_id) : String(payload.target_id || "");
  if (!targetId) throw new ValidationError("Objetivo inválido", "invalid_target");
  await socialRepository.unfollow(query, { followerId: userId, targetType, targetId });
  return { following: false };
}

async function save(query, userId, payload = {}) {
  const businessId = Number(payload.business_id);
  if (!Number.isInteger(businessId) || businessId <= 0) {
    throw new ValidationError("Negocio inválido", "invalid_business");
  }
  await assertBusinessPublic(query, businessId);
  await socialRepository.saveBusiness(query, userId, businessId);
  return { saved: true };
}

async function unsave(query, userId, businessId) {
  const id = Number(businessId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError("Negocio inválido", "invalid_business");
  }
  await socialRepository.unsaveBusiness(query, userId, id);
  return { saved: false };
}

async function listSaved(query, userId) {
  return socialRepository.listSaved(query, userId);
}

async function listLists(query, viewerId, params = {}) {
  const mine = params.mine === "1" || params.mine === "true";
  const curatedOnly = params.curated === "1" || params.curated === "true";
  if (mine && !viewerId) throw new ForbiddenError("Inicia sesión para ver tus listas", "auth_required");
  return socialRepository.listLists(query, {
    ownerId: mine ? viewerId : null,
    curatedOnly,
  });
}

async function getList(query, slug) {
  const list = await socialRepository.findListBySlug(query, slug);
  if (!list) throw new NotFoundError("Lista no encontrada", "list_not_found");
  return list;
}

async function createList(query, userId, payload = {}) {
  const title = String(payload.title || "").trim();
  if (title.length < 3) throw new ValidationError("El título es muy corto", "invalid_title");
  if (title.length > 120) throw new ValidationError("El título es muy largo", "invalid_title");
  const description = String(payload.description || "").trim().slice(0, 500);
  const isCurated = (await isSuperAdmin(query, userId)) && payload.is_curated === true;

  const base = slugify(title) || "lista";
  let slug = base;
  for (let index = 0; index < 5; index += 1) {
    const exists = await query("SELECT 1 FROM business_lists WHERE slug = $1 LIMIT 1", [slug]);
    if (!exists.rows.length) break;
    slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
  }

  await socialRepository.createList(query, {
    ownerId: userId,
    title,
    slug,
    description,
    isCurated,
  });
  return getList(query, slug);
}

async function getListRow(query, listId) {
  const { rows } = await query("SELECT * FROM business_lists WHERE id = $1 LIMIT 1", [listId]);
  if (!rows.length) throw new NotFoundError("Lista no encontrada", "list_not_found");
  return rows[0];
}

async function assertCanManageList(query, userId, list) {
  const superAdmin = await isSuperAdmin(query, userId);
  if (!superAdmin && list.owner_user_id !== userId) {
    throw new ForbiddenError("No puedes gestionar esta lista", "forbidden");
  }
}

async function addListItem(query, userId, listId, payload = {}) {
  const list = await getListRow(query, listId);
  await assertCanManageList(query, userId, list);
  const businessId = Number(payload.business_id);
  if (!Number.isInteger(businessId) || businessId <= 0) {
    throw new ValidationError("Negocio inválido", "invalid_business");
  }
  await assertBusinessPublic(query, businessId);
  const note = String(payload.note || "").trim().slice(0, 300);
  await socialRepository.addListItem(query, { listId: list.id, businessId, note });
  return { ok: true };
}

async function removeListItem(query, userId, listId, businessId) {
  const list = await getListRow(query, listId);
  await assertCanManageList(query, userId, list);
  await socialRepository.removeListItem(query, {
    listId: list.id,
    businessId: Number(businessId),
  });
  return { ok: true };
}

async function getProfile(query, uid, viewerId) {
  const user = await socialRepository.getProfile(query, uid);
  if (!user) throw new NotFoundError("Usuario no encontrado", "user_not_found");
  const superAdmin = await isSuperAdmin(query, viewerId);
  if (user.public_profile === false && viewerId !== uid && !superAdmin) {
    throw new ForbiddenError("Este perfil es privado", "private_profile");
  }

  const [stats, badges, reviews, posts] = await Promise.all([
    socialRepository.getProfileStats(query, uid),
    socialRepository.listBadges(query, uid),
    socialRepository.listProfileReviews(query, uid),
    socialRepository.listPosts(query, { viewerId, authorId: uid, limit: 10, offset: 0 }),
  ]);
  const isFollowing = viewerId && viewerId !== uid
    ? await socialRepository.isFollowing(query, {
        followerId: viewerId,
        targetType: "user",
        targetId: uid,
      })
    : false;

  return {
    user: {
      uid: user.uid,
      name: [user.first_name, user.last_name].filter(Boolean).join(" "),
      avatar: user.avatar,
      bio: user.bio,
      neighborhood: user.neighborhood,
      rank: user.explorer_rank,
      xp: user.explorer_xp,
      trust_score: user.trust_score,
      member_since: user.created_at,
      public_profile: user.public_profile,
    },
    progress: explorerService.progressForXp(user.explorer_xp),
    badges,
    stats,
    reviews,
    posts: posts.map((row) => socialRepository.serializePost(row, viewerId)),
    is_following: Boolean(isFollowing),
  };
}

async function getBusinessSocial(query, businessId, viewerId) {
  await assertBusinessPublic(query, businessId);
  return socialRepository.getBusinessSocial(query, Number(businessId), viewerId);
}

async function report(query, userId, payload = {}) {
  const type = payload.type;
  const id = Number(payload.id);
  const reason = String(payload.reason || "").trim();
  if (!["review", "post", "place"].includes(type)) {
    throw new ValidationError("Tipo de reporte inválido", "invalid_report_type");
  }
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError("Objetivo inválido", "invalid_report_target");
  }
  if (!reason) throw new ValidationError("Escribe el motivo del reporte", "invalid_reason");
  if (reason.length > 500) {
    throw new ValidationError("El motivo no puede exceder 500 caracteres", "invalid_reason");
  }

  if (type === "review") {
    const row = await socialRepository.findReview(query, id, userId);
    if (!row) throw new NotFoundError("Reseña no encontrada", "review_not_found");
    return socialRepository.reportReview(query, { reviewId: id, userId, reason });
  }
  if (type === "post") {
    const row = await socialRepository.findPost(query, id, userId);
    if (!row) throw new NotFoundError("Publicación no encontrada", "post_not_found");
    return socialRepository.reportPost(query, { postId: id, userId, reason });
  }
  await assertBusinessPublic(query, id);
  return socialRepository.reportPlace(query, { businessId: id, userId, reason });
}

export {
  listReviews,
  createReview,
  updateReview,
  deleteReview,
  voteReview,
  listFeed,
  listBusinessPosts,
  listUserPosts,
  createPost,
  deletePost,
  toggleLike,
  listComments,
  createComment,
  deleteComment,
  follow,
  unfollow,
  save,
  unsave,
  listSaved,
  listLists,
  getList,
  createList,
  addListItem,
  removeListItem,
  getProfile,
  getBusinessSocial,
  report,
};
export default {
  listReviews,
  createReview,
  updateReview,
  deleteReview,
  voteReview,
  listFeed,
  listBusinessPosts,
  listUserPosts,
  createPost,
  deletePost,
  toggleLike,
  listComments,
  createComment,
  deleteComment,
  follow,
  unfollow,
  save,
  unsave,
  listSaved,
  listLists,
  getList,
  createList,
  addListItem,
  removeListItem,
  getProfile,
  getBusinessSocial,
  report,
};
