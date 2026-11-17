/* eslint-disable max-lines */
const POSTS_SELECT = `
  SELECT p.id, p.body, p.media, p.created_at, p.updated_at, p.business_id,
         u.uid AS author_uid, u.first_name, u.last_name, u.avatar, u.explorer_rank,
         b.slug AS business_slug, b.name AS business_name, b.logo AS business_logo,
         (SELECT COUNT(*)::int FROM post_likes pl WHERE pl.post_id = p.id) AS like_count,
         (SELECT COUNT(*)::int FROM post_comments pc
          WHERE pc.post_id = p.id AND pc.status = 'published') AS comment_count,
         EXISTS (
           SELECT 1 FROM post_likes pl
           WHERE pl.post_id = p.id AND pl.user_id = $1
         ) AS liked_by_me,
         EXISTS (
           SELECT 1 FROM follows f
           WHERE f.follower_id = $1
             AND (
               (f.target_type = 'business' AND f.target_business_id = p.business_id)
               OR (f.target_type = 'user' AND f.target_user_id = p.author_user_id)
             )
         ) AS from_following
  FROM posts p
  JOIN users u ON u.uid = p.author_user_id
  LEFT JOIN businesses b ON b.id = p.business_id
`;

const REVIEWS_SELECT = `
  SELECT r.id, r.business_id, r.user_id, r.rating, r.body, r.photos,
         r.verified_purchase, r.status, r.created_at, r.updated_at,
         u.uid AS user_uid, u.first_name, u.last_name, u.avatar, u.explorer_rank,
         (SELECT COUNT(*)::int FROM review_votes rv WHERE rv.review_id = r.id) AS helpful_count,
         EXISTS (
           SELECT 1 FROM review_votes rv
           WHERE rv.review_id = r.id AND rv.user_id = $1
         ) AS helpful_by_me
  FROM reviews r
  JOIN users u ON u.uid = r.user_id
`;

function serializePost(row, viewerId) {
  if (!row) return null;
  return {
    id: row.id,
    body: row.body,
    media: row.media || [],
    created_at: row.created_at,
    updated_at: row.updated_at,
    author: {
      uid: row.author_uid,
      name: [row.first_name, row.last_name].filter(Boolean).join(" "),
      avatar: row.avatar,
      rank: row.explorer_rank,
    },
    business: row.business_id
      ? {
          id: row.business_id,
          slug: row.business_slug,
          name: row.business_name,
          logo: row.business_logo,
        }
      : null,
    like_count: row.like_count || 0,
    comment_count: row.comment_count || 0,
    liked_by_me: Boolean(row.liked_by_me),
    is_mine: viewerId != null && row.author_uid === viewerId,
    from_following: Boolean(row.from_following),
  };
}

function serializeReview(row, viewerId) {
  if (!row) return null;
  return {
    id: row.id,
    business_id: row.business_id,
    rating: row.rating,
    body: row.body,
    photos: row.photos || [],
    verified_purchase: Boolean(row.verified_purchase),
    created_at: row.created_at,
    updated_at: row.updated_at,
    user: {
      uid: row.user_uid,
      name: [row.first_name, row.last_name].filter(Boolean).join(" "),
      avatar: row.avatar,
      rank: row.explorer_rank,
    },
    helpful_count: row.helpful_count || 0,
    helpful_by_me: Boolean(row.helpful_by_me),
    is_mine: viewerId != null && row.user_id === viewerId,
  };
}

function serializeComment(row, viewerId) {
  if (!row) return null;
  return {
    id: row.id,
    post_id: row.post_id,
    body: row.body,
    created_at: row.created_at,
    user: {
      uid: row.user_uid,
      name: [row.first_name, row.last_name].filter(Boolean).join(" "),
      avatar: row.avatar,
      rank: row.explorer_rank,
    },
    is_mine: viewerId != null && row.user_id === viewerId,
  };
}

async function listPosts(db, { viewerId = null, businessId = null, authorId = null, limit = 20, offset = 0 } = {}) {
  const params = [viewerId];
  const clauses = ["p.status = 'published'"];
  if (businessId) {
    params.push(businessId);
    clauses.push(`p.business_id = $${params.length}`);
  }
  if (authorId) {
    params.push(authorId);
    clauses.push(`p.author_user_id = $${params.length}`);
  }
  params.push(limit, offset);
  const { rows } = await db(
    `${POSTS_SELECT}
     WHERE ${clauses.join(" AND ")}
     ORDER BY from_following DESC, p.created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return rows;
}

async function findPost(db, id, viewerId = null) {
  const { rows } = await db(`${POSTS_SELECT} WHERE p.id = $2`, [viewerId, id]);
  return rows[0] || null;
}

async function createPost(db, { authorId, businessId = null, body, media = [] }) {
  const { rows } = await db(
    `INSERT INTO posts (author_user_id, business_id, body, media)
     VALUES ($1, $2, $3, $4::jsonb)
     RETURNING id`,
    [authorId, businessId, body, JSON.stringify(media)]
  );
  return rows[0];
}

async function deletePost(db, id) {
  const { rows } = await db("DELETE FROM posts WHERE id = $1 RETURNING id", [id]);
  return rows[0] || null;
}

async function togglePostLike(db, postId, userId) {
  const existing = await db(
    "SELECT 1 FROM post_likes WHERE post_id = $1 AND user_id = $2",
    [postId, userId]
  );
  if (existing.rows.length) {
    await db("DELETE FROM post_likes WHERE post_id = $1 AND user_id = $2", [postId, userId]);
  } else {
    await db(
      `INSERT INTO post_likes (post_id, user_id) VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [postId, userId]
    );
  }
  const { rows } = await db(
    "SELECT COUNT(*)::int AS count FROM post_likes WHERE post_id = $1",
    [postId]
  );
  return { liked: existing.rows.length === 0, count: rows[0].count };
}

async function listComments(db, postId) {
  const { rows } = await db(
    `SELECT c.id, c.post_id, c.user_id, c.body, c.created_at,
            u.uid AS user_uid, u.first_name, u.last_name, u.avatar, u.explorer_rank
     FROM post_comments c
     JOIN users u ON u.uid = c.user_id
     WHERE c.post_id = $1 AND c.status = 'published'
     ORDER BY c.created_at ASC`,
    [postId]
  );
  return rows;
}

async function createComment(db, { postId, userId, body }) {
  const { rows } = await db(
    `INSERT INTO post_comments (post_id, user_id, body)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [postId, userId, body]
  );
  const { rows: full } = await db(
    `SELECT c.id, c.post_id, c.user_id, c.body, c.created_at,
            u.uid AS user_uid, u.first_name, u.last_name, u.avatar, u.explorer_rank
     FROM post_comments c
     JOIN users u ON u.uid = c.user_id
     WHERE c.id = $1`,
    [rows[0].id]
  );
  return full[0];
}

async function deleteComment(db, id) {
  const { rows } = await db(
    "DELETE FROM post_comments WHERE id = $1 RETURNING id, user_id",
    [id]
  );
  return rows[0] || null;
}

async function listReviews(db, { businessId, viewerId = null, limit = 20, offset = 0 }) {
  const { rows } = await db(
    `${REVIEWS_SELECT}
     WHERE r.business_id = $2 AND r.status = 'published'
     ORDER BY r.created_at DESC
     LIMIT $3 OFFSET $4`,
    [viewerId, businessId, limit, offset]
  );
  return rows;
}

async function findReview(db, id, viewerId = null) {
  const { rows } = await db(`${REVIEWS_SELECT} WHERE r.id = $2`, [viewerId, id]);
  return rows[0] || null;
}

async function createReview(db, { businessId, userId, rating, body, photos, verifiedPurchase }) {
  const { rows } = await db(
    `INSERT INTO reviews
       (business_id, user_id, rating, body, photos, verified_purchase)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6)
     RETURNING id`,
    [businessId, userId, rating, body, JSON.stringify(photos), verifiedPurchase]
  );
  return rows[0];
}

async function updateReview(db, id, { rating, body, photos, verifiedPurchase }) {
  await db(
    `UPDATE reviews
     SET rating = $2, body = $3, photos = $4::jsonb, verified_purchase = $5,
         updated_at = now()
     WHERE id = $1`,
    [id, rating, body, JSON.stringify(photos), verifiedPurchase]
  );
}

async function deleteReview(db, id) {
  const { rows } = await db(
    "DELETE FROM reviews WHERE id = $1 RETURNING id, business_id",
    [id]
  );
  return rows[0] || null;
}

async function recomputeBusinessRating(db, businessId) {
  await db(
    `UPDATE businesses
     SET rating_avg = COALESCE((
           SELECT ROUND(AVG(rating)::numeric, 2)
           FROM reviews
           WHERE business_id = $1 AND status = 'published'
         ), 0),
         rating_count = (
           SELECT COUNT(*)::int
           FROM reviews
           WHERE business_id = $1 AND status = 'published'
         )
     WHERE id = $1`,
    [businessId]
  );
}

async function hasDeliveredOrder(db, userId, businessId) {
  const { rows } = await db(
    `SELECT 1 FROM orders
     WHERE user_id = $1 AND business_id = $2 AND status = 'delivered'
     LIMIT 1`,
    [userId, businessId]
  );
  return rows.length > 0;
}

async function toggleReviewVote(db, reviewId, userId) {
  const existing = await db(
    "SELECT 1 FROM review_votes WHERE review_id = $1 AND user_id = $2",
    [reviewId, userId]
  );
  if (existing.rows.length) {
    await db("DELETE FROM review_votes WHERE review_id = $1 AND user_id = $2", [
      reviewId,
      userId,
    ]);
  } else {
    await db(
      `INSERT INTO review_votes (review_id, user_id) VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [reviewId, userId]
    );
  }
  const { rows } = await db(
    "SELECT COUNT(*)::int AS count FROM review_votes WHERE review_id = $1",
    [reviewId]
  );
  return { helpful: existing.rows.length === 0, count: rows[0].count };
}

async function follow(db, { followerId, targetType, targetId }) {
  if (targetType === "business") {
    await db(
      `INSERT INTO follows (follower_id, target_type, target_business_id)
       VALUES ($1, 'business', $2)
       ON CONFLICT DO NOTHING`,
      [followerId, targetId]
    );
  } else {
    await db(
      `INSERT INTO follows (follower_id, target_type, target_user_id)
       VALUES ($1, 'user', $2)
       ON CONFLICT DO NOTHING`,
      [followerId, targetId]
    );
  }
}

async function unfollow(db, { followerId, targetType, targetId }) {
  if (targetType === "business") {
    await db(
      `DELETE FROM follows
       WHERE follower_id = $1 AND target_type = 'business' AND target_business_id = $2`,
      [followerId, targetId]
    );
  } else {
    await db(
      `DELETE FROM follows
       WHERE follower_id = $1 AND target_type = 'user' AND target_user_id = $2`,
      [followerId, targetId]
    );
  }
}

async function isFollowing(db, { followerId, targetType, targetId }) {
  if (!followerId) return false;
  const column = targetType === "business" ? "target_business_id" : "target_user_id";
  const { rows } = await db(
    `SELECT 1 FROM follows
     WHERE follower_id = $1 AND target_type = $2 AND ${column} = $3
     LIMIT 1`,
    [followerId, targetType, targetId]
  );
  return rows.length > 0;
}

async function saveBusiness(db, userId, businessId) {
  await db(
    `INSERT INTO saved_businesses (user_id, business_id) VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [userId, businessId]
  );
}

async function unsaveBusiness(db, userId, businessId) {
  await db("DELETE FROM saved_businesses WHERE user_id = $1 AND business_id = $2", [
    userId,
    businessId,
  ]);
}

async function listSaved(db, userId) {
  const { rows } = await db(
    `SELECT b.id, b.slug, b.name, b.logo, b.category, b.neighborhood,
            b.rating_avg, b.rating_count, b.fulfillment_mode
     FROM saved_businesses s
     JOIN businesses b ON b.id = s.business_id
     WHERE s.user_id = $1 AND b.active = true
     ORDER BY s.created_at DESC`,
    [userId]
  );
  return rows;
}

async function listLists(db, { ownerId = null, curatedOnly = false } = {}) {
  const { rows } = await db(
    `SELECT l.id, l.title, l.slug, l.description, l.is_curated, l.is_public,
            l.owner_user_id, l.created_at,
            COUNT(i.business_id)::int AS items_count
     FROM business_lists l
     LEFT JOIN business_list_items i ON i.list_id = l.id
     WHERE l.is_public = true
       AND ($1::boolean = false OR l.is_curated = true)
       AND ($2::varchar IS NULL OR l.owner_user_id = $2 OR l.is_curated = true)
     GROUP BY l.id
     ORDER BY l.is_curated DESC, l.created_at DESC`,
    [curatedOnly, ownerId]
  );
  return rows;
}

async function findListBySlug(db, slug) {
  const { rows } = await db(
    `SELECT l.id, l.title, l.slug, l.description, l.is_curated, l.is_public,
            l.owner_user_id, l.created_at,
            u.first_name AS owner_first_name, u.last_name AS owner_last_name
     FROM business_lists l
     LEFT JOIN users u ON u.uid = l.owner_user_id
     WHERE l.slug = $1 AND l.is_public = true
     LIMIT 1`,
    [slug]
  );
  if (!rows.length) return null;
  const list = rows[0];
  const { rows: items } = await db(
    `SELECT i.business_id, i.position, i.note,
            b.slug, b.name, b.logo, b.category, b.neighborhood,
            b.rating_avg, b.rating_count, b.fulfillment_mode
     FROM business_list_items i
     JOIN businesses b ON b.id = i.business_id
     WHERE i.list_id = $1 AND b.active = true
     ORDER BY i.position, i.business_id`,
    [list.id]
  );
  return { ...list, items };
}

async function createList(db, { ownerId, title, slug, description, isCurated }) {
  const { rows } = await db(
    `INSERT INTO business_lists (owner_user_id, title, slug, description, is_curated)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [ownerId, title, slug, description, isCurated]
  );
  return rows[0];
}

async function addListItem(db, { listId, businessId, note }) {
  const { rows } = await db(
    "SELECT COALESCE(MAX(position), 0) + 1 AS position FROM business_list_items WHERE list_id = $1",
    [listId]
  );
  await db(
    `INSERT INTO business_list_items (list_id, business_id, position, note)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (list_id, business_id)
     DO UPDATE SET note = EXCLUDED.note`,
    [listId, businessId, rows[0].position, note]
  );
}

async function removeListItem(db, { listId, businessId }) {
  await db("DELETE FROM business_list_items WHERE list_id = $1 AND business_id = $2", [
    listId,
    businessId,
  ]);
}

async function getProfile(db, uid) {
  const { rows } = await db(
    `SELECT uid, first_name, last_name, email, phone, avatar, bio, neighborhood,
            public_profile, explorer_xp, explorer_rank, trust_score, strikes, created_at
     FROM users WHERE uid = $1`,
    [uid]
  );
  return rows[0] || null;
}

async function getProfileStats(db, uid) {
  const { rows } = await db(
    `SELECT
       (SELECT COUNT(*)::int FROM reviews WHERE user_id = $1 AND status = 'published') AS reviews,
       (SELECT COUNT(*)::int FROM posts WHERE author_user_id = $1 AND status = 'published') AS posts,
       (SELECT COUNT(*)::int FROM businesses
        WHERE created_by = $1 AND profile_status IN ('pending_confirmation', 'community', 'active')) AS places,
       (SELECT COUNT(*)::int FROM place_confirmations WHERE user_id = $1) AS confirmations,
       (SELECT COUNT(*)::int FROM follows WHERE target_type = 'user' AND target_user_id = $1) AS followers,
       (SELECT COUNT(*)::int FROM follows WHERE follower_id = $1) AS following`,
    [uid]
  );
  return rows[0];
}

async function listProfileReviews(db, uid) {
  const { rows } = await db(
    `SELECT r.id, r.rating, r.body, r.created_at, r.business_id,
            b.slug AS business_slug, b.name AS business_name, b.logo AS business_logo
     FROM reviews r
     JOIN businesses b ON b.id = r.business_id
     WHERE r.user_id = $1 AND r.status = 'published'
     ORDER BY r.created_at DESC
     LIMIT 10`,
    [uid]
  );
  return rows;
}

async function listBadges(db, uid) {
  const { rows } = await db(
    "SELECT badge_key, awarded_at FROM explorer_badges WHERE user_id = $1 ORDER BY awarded_at",
    [uid]
  );
  return rows;
}

async function findPublicBusiness(db, businessId) {
  const { rows } = await db(
    `SELECT id, slug, name, logo, category, neighborhood, rating_avg, rating_count,
            fulfillment_mode, active
     FROM businesses
     WHERE id = $1 AND active = true AND profile_status IN ('community', 'active')`,
    [businessId]
  );
  return rows[0] || null;
}

async function getBusinessSocial(db, businessId, viewerId = null) {
  const { rows } = await db(
    `SELECT b.id, b.rating_avg, b.rating_count,
            (SELECT COUNT(*)::int FROM follows f
             WHERE f.target_type = 'business' AND f.target_business_id = b.id) AS followers_count,
            (SELECT COUNT(*)::int FROM posts p
             WHERE p.business_id = b.id AND p.status = 'published') AS posts_count
     FROM businesses b
     WHERE b.id = $1 AND b.active = true`,
    [businessId]
  );
  if (!rows.length) return null;
  const social = rows[0];
  social.is_following = viewerId
    ? await isFollowing(db, {
        followerId: viewerId,
        targetType: "business",
        targetId: businessId,
      })
    : false;
  if (viewerId) {
    const saved = await db(
      "SELECT 1 FROM saved_businesses WHERE user_id = $1 AND business_id = $2 LIMIT 1",
      [viewerId, businessId]
    );
    social.is_saved = saved.rows.length > 0;
  } else {
    social.is_saved = false;
  }
  return social;
}

async function reportReview(db, { reviewId, userId, reason }) {
  const { rows } = await db(
    `INSERT INTO review_reports (review_id, reporter_user_id, reason)
     VALUES ($1, $2, $3) RETURNING id, status, created_at`,
    [reviewId, userId, reason]
  );
  return rows[0];
}

async function reportPost(db, { postId, userId, reason }) {
  const { rows } = await db(
    `INSERT INTO post_reports (post_id, reporter_user_id, reason)
     VALUES ($1, $2, $3) RETURNING id, status, created_at`,
    [postId, userId, reason]
  );
  return rows[0];
}

async function reportPlace(db, { businessId, userId, reason }) {
  const { rows } = await db(
    `INSERT INTO place_reports (business_id, reporter_user_id, reason)
     VALUES ($1, $2, $3) RETURNING id, status, created_at`,
    [businessId, userId, reason]
  );
  return rows[0];
}

export {
  serializePost,
  serializeReview,
  serializeComment,
  listPosts,
  findPost,
  createPost,
  deletePost,
  togglePostLike,
  listComments,
  createComment,
  deleteComment,
  listReviews,
  findReview,
  createReview,
  updateReview,
  deleteReview,
  recomputeBusinessRating,
  hasDeliveredOrder,
  toggleReviewVote,
  follow,
  unfollow,
  isFollowing,
  saveBusiness,
  unsaveBusiness,
  listSaved,
  listLists,
  findListBySlug,
  createList,
  addListItem,
  removeListItem,
  getProfile,
  getProfileStats,
  listProfileReviews,
  listBadges,
  findPublicBusiness,
  getBusinessSocial,
  reportReview,
  reportPost,
  reportPlace,
};
export default {
  serializePost,
  serializeReview,
  serializeComment,
  listPosts,
  findPost,
  createPost,
  deletePost,
  togglePostLike,
  listComments,
  createComment,
  deleteComment,
  listReviews,
  findReview,
  createReview,
  updateReview,
  deleteReview,
  recomputeBusinessRating,
  hasDeliveredOrder,
  toggleReviewVote,
  follow,
  unfollow,
  isFollowing,
  saveBusiness,
  unsaveBusiness,
  listSaved,
  listLists,
  findListBySlug,
  createList,
  addListItem,
  removeListItem,
  getProfile,
  getProfileStats,
  listProfileReviews,
  listBadges,
  findPublicBusiness,
  getBusinessSocial,
  reportReview,
  reportPost,
  reportPlace,
};
