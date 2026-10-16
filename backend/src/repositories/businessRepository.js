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
  "delivery_max_distance_km",
  "delivery_time_estimate",
  "active",
  "orders_paused",
  "reputation_exempt",
];

const JSONB_FIELDS = new Set(["address", "hours"]);

const serialize = (key, value) =>
  JSONB_FIELDS.has(key) && value !== null && typeof value !== "string" ? JSON.stringify(value) : value;

async function create(db, data) {
  const fields = [];
  const values = [];
  for (const key of BUSINESS_FIELDS) {
    if (data[key] !== undefined) {
      fields.push(key);
      values.push(serialize(key, data[key]));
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
       (SELECT COUNT(*) FROM business_members m WHERE m.business_id = b.id)::int AS members_count
     FROM businesses b
     ${where}
     ORDER BY b.created_at DESC`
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
            b.timezone, b.delivery_max_distance_km, b.delivery_time_estimate, b.active, b.orders_paused, m.role
     FROM businesses b
     JOIN business_members m ON m.business_id = b.id
     WHERE m.user_id = $1 AND m.role = 'admin'
     ORDER BY b.name`,
    [uid]
  );
  return rows;
}

export {
  create,
  findAll,
  findById,
  findBySlug,
  slugExists,
  update,
  remove,
  listMembers,
  listForUser,
  addMember,
  removeMember,
};
export default {
  create,
  findAll,
  findById,
  findBySlug,
  slugExists,
  update,
  remove,
  listMembers,
  listForUser,
  addMember,
  removeMember,
};