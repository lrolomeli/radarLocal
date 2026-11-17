const BUSINESS_FIELDS = [
  "slug",
  "name",
  "description",
  "category",
  "logo",
  "banner",
  "address",
  "hours",
  "timezone",
  "delivery_time_estimate",
  "delivery_enabled",
  "direct_sales_enabled",
  "pickup_enabled",
  "direct_delivery_mode",
  "direct_delivery_fixed_fee",
  "direct_delivery_block_meters",
  "direct_delivery_block_price",
  "direct_delivery_max_distance_km",
  "direct_delivery_time_estimate",
  "active",
  "orders_paused",
  "catalog_images_enabled",
  "reputation_exempt",
  "home_hidden",
  "home_position",
  "created_by",
  "publication_requested_at",
  "published_at",
  "consent_status",
  "consent_source",
  "consent_approved_at",
  "consent_approved_by",
  "profile_status",
  "source",
  "verified",
  "verified_at",
  "verified_by",
  "latitude",
  "longitude",
  "geohash",
  "place_key",
  "neighborhood",
  "fulfillment_mode",
  "delivery_fee",
  "delivery_min_order",
  "delivery_notes",
  "address_public",
  "rating_avg",
  "rating_count",
  "recommendations_count",
  "confirmed_at",
];

const JSONB_FIELDS = new Set(["address", "hours"]);

const serialize = (key, value) =>
  JSONB_FIELDS.has(key) && value !== null && typeof value !== "string" ? JSON.stringify(value) : value;

async function create(db, data) {
  const fields = [];
  const values = [];
  const payload = { ...data };
  if (payload.home_position === undefined) {
    const { rows } = await db(
      "SELECT COALESCE(MAX(home_position), -1) + 1 AS next_position FROM businesses"
    );
    payload.home_position = rows[0].next_position;
  }
  for (const key of BUSINESS_FIELDS) {
    if (payload[key] !== undefined) {
      fields.push(key);
      values.push(serialize(key, payload[key]));
    }
  }
  const placeholders = fields.map((_, idx) => `$${idx + 1}`).join(", ");
  const { rows } = await db(
    `INSERT INTO businesses (${fields.join(", ")}) VALUES (${placeholders}) RETURNING *`,
    values
  );
  return rows[0];
}

async function findAll(db, { activeOnly = false } = {}) {
  const where = activeOnly ? "WHERE active = true" : "";
  const { rows } = await db(
    `SELECT b.*,
       (SELECT COUNT(*) FROM products p WHERE p.business_id = b.id)::int AS products_count,
       (SELECT COUNT(*) FROM business_members m WHERE m.business_id = b.id)::int AS members_count,
       (b.active = false AND b.publication_requested_at IS NOT NULL) AS publication_pending,
       u.first_name AS creator_first_name,
       u.last_name AS creator_last_name,
       u.phone AS creator_phone,
       u.email AS creator_email
     FROM businesses b
     LEFT JOIN users u ON u.uid = b.created_by
     ${where}
     ORDER BY b.created_at DESC`
  );
  return rows;
}

async function dashboardSummary(db) {
  const { rows } = await db(
    `SELECT COUNT(*)::int AS total_businesses,
            COUNT(*) FILTER (WHERE active = true)::int AS active_businesses,
            COUNT(*) FILTER (WHERE active = false AND publication_requested_at IS NOT NULL)::int
              AS pending_businesses
     FROM businesses`
  );
  return rows[0];
}

async function findPendingForDashboard(db, limit = 5) {
  const { rows } = await db(
    `SELECT b.id, b.name, b.slug, b.logo, b.publication_requested_at,
            u.first_name AS creator_first_name,
            u.last_name AS creator_last_name,
            u.phone AS creator_phone,
            u.email AS creator_email
     FROM businesses b
     LEFT JOIN users u ON u.uid = b.created_by
     WHERE b.active = false AND b.publication_requested_at IS NOT NULL
     ORDER BY b.publication_requested_at DESC
     LIMIT $1`,
    [limit]
  );
  return rows;
}

async function findById(db, id) {
  const { rows } = await db("SELECT * FROM businesses WHERE id = $1", [id]);
  return rows[0] || null;
}

async function findBySlug(db, slug, { activeOnly = false } = {}) {
  const where = activeOnly ? "AND active = true" : "";
  const { rows } = await db(`SELECT * FROM businesses WHERE slug = $1 ${where}`, [slug]);
  return rows[0] || null;
}

async function slugExists(db, slug, excludeId = null) {
  const { rows } = await db(
    "SELECT id FROM businesses WHERE slug = $1 AND ($2::int IS NULL OR id <> $2)",
    [slug, excludeId]
  );
  return rows.length > 0;
}

async function update(db, id, fields) {
  const setClauses = [];
  const values = [];
  let i = 1;
  for (const key of BUSINESS_FIELDS) {
    if (fields[key] !== undefined) {
      setClauses.push(`${key} = $${i++}`);
      values.push(serialize(key, fields[key]));
    }
  }
  if (!setClauses.length) return findById(db, id);
  values.push(id);
  const { rows } = await db(
    `UPDATE businesses SET ${setClauses.join(", ")} WHERE id = $${i} RETURNING *`,
    values
  );
  return rows[0] || null;
}

async function remove(db, id) {
  const { rows } = await db("DELETE FROM businesses WHERE id = $1 RETURNING *", [id]);
  return rows[0] || null;
}

async function reorderHome(transaction, ids) {
  await transaction(
    `UPDATE businesses b
     SET home_position = ordered.position
     FROM (
       SELECT id, ordinality - 1 AS position
       FROM unnest($1::int[]) WITH ORDINALITY AS t(id, ordinality)
     ) ordered
     WHERE b.id = ordered.id`,
    [ids]
  );
  const { rows } = await transaction(
    "SELECT id, home_position FROM businesses ORDER BY home_position, id"
  );
  return rows;
}

async function listMembers(db, businessId) {
  const { rows } = await db(
    `SELECT u.uid, u.email, u.phone, u.first_name, u.last_name, m.role, m.created_at
     FROM business_members m
     JOIN users u ON u.uid = m.user_id
     WHERE m.business_id = $1
     ORDER BY m.created_at`,
    [businessId]
  );
  return rows;
}

async function addMember(db, businessId, userId, role = "admin") {
  const { rows } = await db(
    `INSERT INTO business_members (user_id, business_id, role)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, business_id) DO UPDATE SET role = EXCLUDED.role
     RETURNING *`,
    [userId, businessId, role]
  );
  return rows[0];
}

async function removeMember(db, businessId, userId) {
  const { rows } = await db(
    "DELETE FROM business_members WHERE business_id = $1 AND user_id = $2 RETURNING *",
    [businessId, userId]
  );
  return rows[0] || null;
}

async function listForUser(db, uid) {
  const { rows } = await db(
    `SELECT b.id, b.slug, b.name, b.description, b.category, b.logo, b.banner, b.address, b.hours,
            b.timezone, b.delivery_time_estimate, b.delivery_enabled, b.active, b.orders_paused,
            b.catalog_images_enabled,
            b.direct_sales_enabled, b.direct_delivery_mode, b.direct_delivery_fixed_fee,
            b.direct_delivery_block_meters, b.direct_delivery_block_price,
            b.direct_delivery_max_distance_km, b.direct_delivery_time_estimate,
            b.self_fulfillment_status, b.self_fulfillment_requested_at,
            b.self_fulfillment_approved_at, b.pickup_enabled,
            b.fulfillment_suspended_reason, b.fulfillment_suspended_at,
            b.commission_blocked, b.commission_blocked_at,
            b.publication_requested_at, b.published_at, b.created_by, m.role,
            b.consent_status, b.consent_source, b.consent_approved_at
     FROM businesses b
     JOIN business_members m ON m.business_id = b.id
     WHERE m.user_id = $1 AND m.role = 'admin'
     ORDER BY b.name`,
    [uid]
  );
  return rows;
}

async function findPendingByCreator(db, uid) {
  const { rows } = await db(
    `SELECT * FROM businesses
     WHERE created_by = $1 AND active = false AND publication_requested_at IS NOT NULL
     LIMIT 1`,
    [uid]
  );
  return rows[0] || null;
}

async function setConsent(db, id, { status, source = null, approvedBy = null }) {
  const { rows } = await db(
    `UPDATE businesses
     SET consent_status = $2::varchar,
         consent_source = $3::varchar,
         consent_approved_at = CASE WHEN $2::varchar = 'approved' THEN now() ELSE NULL END,
         consent_approved_by = CASE WHEN $2::varchar = 'approved' THEN $4::varchar ELSE NULL END
     WHERE id = $1
     RETURNING *`,
    [id, status, source, approvedBy]
  );
  return rows[0] || null;
}

async function requestPublication(db, id) {
  const { rows } = await db(
    `UPDATE businesses
     SET publication_requested_at = now()
     WHERE id = $1 AND active = false
     RETURNING *`,
    [id]
  );
  return rows[0] || null;
}

async function removeOwnDraft(db, id, uid) {
  const { rows } = await db(
    `DELETE FROM businesses b
     WHERE b.id = $1
       AND b.created_by = $2
       AND b.active = false
       AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.business_id = b.id)
     RETURNING b.*`,
    [id, uid]
  );
  return rows[0] || null;
}

export {
  create,
  findAll,
  dashboardSummary,
  findPendingForDashboard,
  findById,
  findBySlug,
  slugExists,
  update,
  remove,
  reorderHome,
  listMembers,
  listForUser,
  addMember,
  removeMember,
  findPendingByCreator,
  requestPublication,
  removeOwnDraft,
  setConsent,
};
export default {
  create,
  findAll,
  dashboardSummary,
  findPendingForDashboard,
  findById,
  findBySlug,
  slugExists,
  update,
  remove,
  reorderHome,
  listMembers,
  listForUser,
  addMember,
  removeMember,
  findPendingByCreator,
  requestPublication,
  removeOwnDraft,
  setConsent,
};
