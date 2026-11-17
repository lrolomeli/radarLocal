const FEED_SELECT = `
  SELECT p.id, p.product_name, p.category, p.price, p.currency, p.quantity, p.unit,
         p.purchased_at, p.created_at, p.is_anonymous, p.photo_url, p.status,
         u.uid AS user_uid, u.first_name, u.last_name, u.avatar, u.explorer_rank,
         b.id AS business_id, b.slug AS business_slug, b.name AS business_name,
         b.logo AS business_logo, b.neighborhood AS business_neighborhood,
         b.verified AS business_verified
  FROM market_purchases p
  JOIN users u ON u.uid = p.user_id
  JOIN businesses b ON b.id = p.business_id
`;

function serializePurchase(row, { includeUser = true } = {}) {
  if (!row) return null;
  const user =
    includeUser && !row.is_anonymous
      ? {
          uid: row.user_uid,
          name: [row.first_name, row.last_name].filter(Boolean).join(" "),
          avatar: row.avatar,
          rank: row.explorer_rank,
        }
      : null;

  return {
    id: row.id,
    product_name: row.product_name,
    category: row.category,
    price: Number(row.price),
    currency: row.currency,
    quantity: row.quantity === null ? null : Number(row.quantity),
    unit: row.unit,
    purchased_at: row.purchased_at,
    created_at: row.created_at,
    is_anonymous: row.is_anonymous,
    photo_url: row.photo_url,
    status: row.status,
    user,
    business: {
      id: row.business_id,
      slug: row.business_slug,
      name: row.business_name,
      logo: row.business_logo,
      neighborhood: row.business_neighborhood,
      verified: Boolean(row.business_verified),
    },
  };
}

async function findById(db, id) {
  const { rows } = await db(`${FEED_SELECT} WHERE p.id = $1`, [id]);
  return rows[0] || null;
}

async function createPurchase(db, data) {
  const { rows } = await db(
    `INSERT INTO market_purchases
       (user_id, business_id, product_name, product_key, category, price, currency,
        quantity, unit, purchased_at, notes, photo_url, latitude, longitude,
        checkin_distance_m, is_anonymous)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
     RETURNING id`,
    [
      data.userId,
      data.businessId,
      data.productName,
      data.productKey,
      data.category,
      data.price,
      data.currency,
      data.quantity,
      data.unit,
      data.purchasedAt,
      data.notes,
      data.photoUrl,
      data.latitude,
      data.longitude,
      data.checkinDistanceM,
      data.isAnonymous,
    ]
  );
  return findById(db, rows[0].id);
}

async function findFeed(db, { limit = 20, offset = 0 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);
  const safeOffset = Math.max(Number(offset) || 0, 0);
  const { rows } = await db(
    `${FEED_SELECT}
     WHERE p.status = 'active'
     ORDER BY p.created_at DESC
     LIMIT $1 OFFSET $2`,
    [safeLimit, safeOffset]
  );
  return rows;
}

async function findMine(db, userId, { limit = 50, offset = 0 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);
  const { rows } = await db(
    `${FEED_SELECT}
     WHERE p.user_id = $1
     ORDER BY p.purchased_at DESC, p.created_at DESC
     LIMIT $2 OFFSET $3`,
    [userId, safeLimit, safeOffset]
  );
  return rows;
}

async function findByBusiness(db, businessId, { limit = 20, offset = 0 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);
  const safeOffset = Math.max(Number(offset) || 0, 0);
  const { rows } = await db(
    `${FEED_SELECT}
     WHERE p.business_id = $1 AND p.status = 'active'
     ORDER BY p.purchased_at DESC, p.created_at DESC
     LIMIT $2 OFFSET $3`,
    [businessId, safeLimit, safeOffset]
  );
  return rows;
}

async function findPublicBusiness(db, businessId) {
  const { rows } = await db(
    `SELECT id, name, slug, category, logo, neighborhood, latitude, longitude, verified
     FROM businesses
     WHERE id = $1
       AND active = true
       AND profile_status IN ('community', 'active')`,
    [businessId]
  );
  return rows[0] || null;
}

async function searchBusinesses(db, { q = "", limit = 20 } = {}) {
  const term = String(q || "").trim();
  const like = `%${term}%`;
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 30);
  const { rows } = await db(
    `SELECT id, name, slug, category, logo, neighborhood, latitude, longitude, verified
     FROM businesses
     WHERE active = true
       AND profile_status IN ('community', 'active')
       AND ($1 = '' OR name ILIKE $2 OR category ILIKE $2 OR neighborhood ILIKE $2)
     ORDER BY home_position ASC, name ASC
     LIMIT $3`,
    [term, like, safeLimit]
  );
  return rows;
}

async function businessStats(db, businessId) {
  const { rows } = await db(
    `SELECT COUNT(*)::int AS purchases_count,
            COUNT(DISTINCT user_id)::int AS contributors_count,
            MAX(purchased_at) AS last_purchase_at
     FROM market_purchases
     WHERE business_id = $1 AND status = 'active'`,
    [businessId]
  );
  return rows[0];
}

async function suggestProducts(db, { q = "", limit = 10 } = {}) {
  const term = String(q || "").trim();
  const like = `${term}%`;
  const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 20);
  const { rows } = await db(
    `SELECT product_key, MIN(product_name) AS name, COUNT(*)::int AS count
     FROM market_purchases
     WHERE status = 'active'
       AND ($1 = '' OR product_key LIKE $2)
     GROUP BY product_key
     ORDER BY count DESC, name ASC
     LIMIT $3`,
    [term, like, safeLimit]
  );
  return rows;
}

async function countDailyPurchases(db, userId) {
  const { rows } = await db(
    `SELECT COUNT(*)::int AS count
     FROM market_purchases
     WHERE user_id = $1 AND created_at >= date_trunc('day', now())`,
    [userId]
  );
  return rows[0]?.count || 0;
}

async function findDuplicate(db, { userId, businessId, productKey, price, purchasedAt }) {
  const { rows } = await db(
    `SELECT id
     FROM market_purchases
     WHERE user_id = $1
       AND business_id = $2
       AND product_key = $3
       AND price = $4
       AND purchased_at >= date_trunc('day', $5::timestamptz)
       AND purchased_at < date_trunc('day', $5::timestamptz) + interval '1 day'
     LIMIT 1`,
    [userId, businessId, productKey, price, purchasedAt]
  );
  return rows[0] || null;
}

async function reportPurchase(db, { purchaseId, userId, reason }) {
  const { rows } = await db(
    `INSERT INTO market_purchase_reports (purchase_id, reporter_user_id, reason)
     VALUES ($1, $2, $3)
     RETURNING id, purchase_id, reporter_user_id, reason, status, created_at`,
    [purchaseId, userId, reason]
  );
  return rows[0];
}

export {
  serializePurchase,
  findById,
  createPurchase,
  findFeed,
  findMine,
  findByBusiness,
  findPublicBusiness,
  searchBusinesses,
  businessStats,
  suggestProducts,
  countDailyPurchases,
  findDuplicate,
  reportPurchase,
};
export default {
  serializePurchase,
  findById,
  createPurchase,
  findFeed,
  findMine,
  findByBusiness,
  findPublicBusiness,
  searchBusinesses,
  businessStats,
  suggestProducts,
  countDailyPurchases,
  findDuplicate,
  reportPurchase,
};
