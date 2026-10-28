const COUPON_SELECT = `
  SELECT c.id, c.code, c.description, c.business_id, c.active, c.expires_at, c.created_at,
         c.covers_service, c.system_kind,
         b.name AS business_name, b.slug AS business_slug
  FROM coupons c
  LEFT JOIN businesses b ON b.id = c.business_id
`;

async function listCoupons(db, { search } = {}) {
  const values = [];
  let where = "";
  if (search) {
    values.push(`%${String(search).trim()}%`);
    where = `WHERE c.code ILIKE $1 OR c.description ILIKE $1`;
  }
  const { rows } = await db(
    `${COUPON_SELECT}
     ${where}
     ORDER BY c.created_at DESC`,
    values
  );
  const { rows: counts } = await db(
    `SELECT coupon_id, COUNT(*) AS total,
            COUNT(*) FILTER (WHERE status = 'used') AS used
     FROM coupon_redemptions
     GROUP BY coupon_id`
  );
  const byId = new Map(counts.map((row) => [row.coupon_id, row]));
  return rows.map((coupon) => ({
    ...coupon,
    redemptions: Number(byId.get(coupon.id)?.total) || 0,
    used: Number(byId.get(coupon.id)?.used) || 0,
  }));
}

async function countActive(db) {
  const { rows } = await db(
    `SELECT COUNT(*)::int AS active_coupons
     FROM coupons
     WHERE active = true AND (expires_at IS NULL OR expires_at > now())`
  );
  return rows[0]?.active_coupons || 0;
}

async function findCouponById(db, id) {
  const { rows } = await db(`${COUPON_SELECT} WHERE c.id = $1`, [id]);
  return rows[0] || null;
}

async function findCouponByCode(db, code) {
  const { rows } = await db(
    `SELECT * FROM coupons WHERE upper(code) = upper($1)`,
    [code]
  );
  return rows[0] || null;
}

async function findSystemCoupon(db, kind) {
  const { rows } = await db(
    `SELECT * FROM coupons
     WHERE system_kind = $1 AND active = true
       AND (expires_at IS NULL OR expires_at > now())
     LIMIT 1`,
    [kind]
  );
  return rows[0] || null;
}

async function createCoupon(db, { code, description, businessId, active, expiresAt }) {
  const { rows } = await db(
    `INSERT INTO coupons (code, description, business_id, active, expires_at)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [code, description || "", businessId || null, active !== false, expiresAt || null]
  );
  return rows[0];
}

async function updateCoupon(db, id, fields) {
  const columns = {
    code: "code",
    description: "description",
    businessId: "business_id",
    active: "active",
    expiresAt: "expires_at",
  };
  const setClauses = [];
  const values = [];
  let i = 1;
  for (const [key, column] of Object.entries(columns)) {
    if (fields[key] !== undefined) {
      setClauses.push(`${column} = $${i++}`);
      values.push(fields[key]);
    }
  }
  if (!setClauses.length) return findCouponById(db, id);
  values.push(id);
  const { rows } = await db(
    `UPDATE coupons SET ${setClauses.join(", ")} WHERE id = $${i} RETURNING *`,
    values
  );
  return rows[0] || null;
}

async function deleteCoupon(db, id) {
  await db("DELETE FROM coupons WHERE id = $1", [id]);
}

async function createRedemption(db, { couponId, userId }) {
  const { rows } = await db(
    `INSERT INTO coupon_redemptions (coupon_id, user_id)
     VALUES ($1, $2)
     RETURNING *`,
    [couponId, userId]
  );
  return rows[0];
}

async function findRedemptionByUserAndCoupon(db, userId, couponId) {
  const { rows } = await db(
    "SELECT * FROM coupon_redemptions WHERE user_id = $1 AND coupon_id = $2 LIMIT 1",
    [userId, couponId]
  );
  return rows[0] || null;
}

async function countRedemptionsForCouponUser(db, couponId, userId) {
  const { rows } = await db(
    "SELECT COUNT(*)::int AS total FROM coupon_redemptions WHERE coupon_id = $1 AND user_id = $2",
    [couponId, userId]
  );
  return Number(rows[0]?.total) || 0;
}

async function listRedemptionsByUser(db, userId) {
  const { rows } = await db(
    `SELECT r.id, r.status, r.redeemed_at, r.used_at, r.order_id,
            c.code, c.description, c.expires_at, c.business_id, c.covers_service, c.system_kind,
            b.name AS business_name, b.slug AS business_slug
     FROM coupon_redemptions r
     JOIN coupons c ON c.id = r.coupon_id
     LEFT JOIN businesses b ON b.id = c.business_id
     WHERE r.user_id = $1
     ORDER BY r.redeemed_at DESC`,
    [userId]
  );
  return rows;
}

async function listAvailableForBusiness(db, userId, businessId, { excludeOrderId = null } = {}) {
  const { rows } = await db(
    `SELECT DISTINCT ON (c.code)
            r.id, r.coupon_id, c.code, c.description, c.business_id, c.expires_at,
            c.covers_service, c.system_kind
     FROM coupon_redemptions r
     JOIN coupons c ON c.id = r.coupon_id
     WHERE r.user_id = $1
       AND c.active = true
       AND (c.expires_at IS NULL OR c.expires_at > now())
       AND (c.business_id IS NULL OR c.business_id = $2)
       AND (r.status = 'available' OR ($3::int IS NOT NULL AND r.order_id = $3))
     ORDER BY c.code,
              CASE WHEN $3::int IS NOT NULL AND r.order_id = $3 THEN 0 ELSE 1 END,
              r.redeemed_at`,
    [userId, businessId, excludeOrderId]
  );
  return rows;
}

async function markUsed(q, id, orderId) {
  const { rows } = await q(
    `UPDATE coupon_redemptions
     SET status = 'used', order_id = $1, used_at = now()
     WHERE id = $2
     RETURNING *`,
    [orderId, id]
  );
  return rows[0] || null;
}

async function restore(q, id) {
  const { rows } = await q(
    `UPDATE coupon_redemptions
     SET status = 'available', order_id = NULL, used_at = NULL
     WHERE id = $1
     RETURNING *`,
    [id]
  );
  return rows[0] || null;
}

export {
  listCoupons,
  countActive,
  findCouponById,
  findCouponByCode,
  findSystemCoupon,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  createRedemption,
  findRedemptionByUserAndCoupon,
  countRedemptionsForCouponUser,
  listRedemptionsByUser,
  listAvailableForBusiness,
  markUsed,
  restore,
};
export default {
  listCoupons,
  countActive,
  findCouponById,
  findCouponByCode,
  findSystemCoupon,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  createRedemption,
  findRedemptionByUserAndCoupon,
  countRedemptionsForCouponUser,
  listRedemptionsByUser,
  listAvailableForBusiness,
  markUsed,
  restore,
};
