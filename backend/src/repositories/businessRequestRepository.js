const REQUEST_SELECT = `
  SELECT r.*, u.first_name, u.last_name, u.phone AS user_phone, u.email AS user_email,
         b.name AS linked_business_name, b.slug AS linked_business_slug
  FROM business_registration_requests r
  LEFT JOIN users u ON u.uid = r.user_id
  LEFT JOIN businesses b ON b.id = r.business_id
`;

async function findById(db, id) {
  const { rows } = await db(`${REQUEST_SELECT} WHERE r.id = $1`, [id]);
  return rows[0] || null;
}

async function createRequest(db, data) {
  const { rows } = await db(
    `INSERT INTO business_registration_requests
       (user_id, business_name, category, address, latitude, longitude, neighborhood,
        contact_phone, notes, source, business_id)
     VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9, $10, $11)
     RETURNING id`,
    [
      data.userId,
      data.businessName,
      data.category,
      JSON.stringify(data.address || {}),
      data.latitude,
      data.longitude,
      data.neighborhood,
      data.contactPhone,
      data.notes,
      data.source,
      data.businessId,
    ]
  );
  return findById(db, rows[0].id);
}

async function listMine(db, userId) {
  const { rows } = await db(
    `${REQUEST_SELECT}
     WHERE r.user_id = $1
     ORDER BY r.created_at DESC`,
    [userId]
  );
  return rows;
}

async function listRequests(db, { status = null, q = "" } = {}) {
  const term = String(q || "").trim();
  const like = `%${term}%`;
  const { rows } = await db(
    `${REQUEST_SELECT}
     WHERE ($1::text IS NULL OR r.status = $1)
       AND (
         $2::text = ''
         OR r.business_name ILIKE $3
         OR u.phone ILIKE $3
         OR u.email ILIKE $3
         OR r.contact_phone ILIKE $3
       )
     ORDER BY r.created_at DESC`,
    [status, term, like]
  );
  return rows;
}

async function countRecentByUser(db, userId) {
  const { rows } = await db(
    `SELECT COUNT(*)::int AS count
     FROM business_registration_requests
     WHERE user_id = $1 AND created_at >= now() - interval '24 hours'`,
    [userId]
  );
  return rows[0]?.count || 0;
}

async function updateRequest(db, id, fields = {}) {
  const allowed = [
    "status",
    "assigned_to",
    "contacted_at",
    "activated_business_id",
    "rejection_reason",
  ];
  const keys = allowed.filter((key) => fields[key] !== undefined);
  if (!keys.length) return findById(db, id);
  const values = keys.map((key) => fields[key]);
  const set = keys.map((key, index) => `${key} = $${index + 1}`).join(", ");
  values.push(id);
  await db(
    `UPDATE business_registration_requests
     SET ${set}, updated_at = now()
     WHERE id = $${values.length}`,
    values
  );
  return findById(db, id);
}

async function createInvite(db, data) {
  const { rows } = await db(
    `INSERT INTO invite_tokens
       (token, type, created_by, max_uses, expires_at, prefill)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)
     RETURNING *`,
    [
      data.token,
      data.type,
      data.createdBy,
      data.maxUses,
      data.expiresAt,
      JSON.stringify(data.prefill || {}),
    ]
  );
  return rows[0];
}

async function findInviteByToken(db, token) {
  const { rows } = await db("SELECT * FROM invite_tokens WHERE token = $1 LIMIT 1", [token]);
  return rows[0] || null;
}

async function incrementInviteUse(db, id) {
  const { rows } = await db(
    `UPDATE invite_tokens
     SET uses = uses + 1
     WHERE id = $1 AND uses < max_uses
     RETURNING *`,
    [id]
  );
  return rows[0] || null;
}

async function listInvites(db) {
  const { rows } = await db(
    `SELECT i.*, u.first_name AS creator_first_name, u.last_name AS creator_last_name
     FROM invite_tokens i
     LEFT JOIN users u ON u.uid = i.created_by
     ORDER BY i.created_at DESC`
  );
  return rows;
}

async function findInviteById(db, id) {
  const { rows } = await db("SELECT * FROM invite_tokens WHERE id = $1 LIMIT 1", [id]);
  return rows[0] || null;
}

async function deleteInvite(db, id) {
  const { rows } = await db("DELETE FROM invite_tokens WHERE id = $1 RETURNING id", [id]);
  return rows[0] || null;
}

export {
  findById,
  createRequest,
  listMine,
  listRequests,
  countRecentByUser,
  updateRequest,
  createInvite,
  findInviteByToken,
  incrementInviteUse,
  listInvites,
  findInviteById,
  deleteInvite,
};
export default {
  findById,
  createRequest,
  listMine,
  listRequests,
  countRecentByUser,
  updateRequest,
  createInvite,
  findInviteByToken,
  incrementInviteUse,
  listInvites,
  findInviteById,
  deleteInvite,
};
