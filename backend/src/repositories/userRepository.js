async function findByUid(db, uid) {
  const { rows } = await db("SELECT * FROM users WHERE uid = $1", [uid]);
  return rows[0] || null;
}

async function findByPhone(db, phone) {
  const { rows } = await db("SELECT * FROM users WHERE phone = $1", [phone]);
  return rows[0] || null;
}

async function findByEmail(db, email) {
  const { rows } = await db("SELECT * FROM users WHERE email = $1", [email]);
  return rows[0] || null;
}

async function create(db, { uid, email, passwordHash, firstName, lastName, phone }) {
  const { rows } = await db(
    `INSERT INTO users (uid, email, password_hash, first_name, last_name, phone, phone_verified)
     VALUES ($1, $2, $3, $4, $5, $6, true)
     RETURNING *`,
    [uid, email, passwordHash, firstName, lastName, phone]
  );
  return rows[0];
}

async function setEmailVerified(db, uid) {
  await db("UPDATE users SET email_verified = true WHERE uid = $1", [uid]);
}

async function updatePassword(db, uid, passwordHash) {
  await db("UPDATE users SET password_hash = $1 WHERE uid = $2", [passwordHash, uid]);
}

async function listAll(db, { search } = {}) {
  const clauses = [];
  const values = [];
  if (search) {
    const term = `%${String(search).trim()}%`;
    values.push(term);
    clauses.push(
      `(u.first_name ILIKE $1 OR u.last_name ILIKE $1 OR u.email ILIKE $1 OR u.phone ILIKE $1)`
    );
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";

  const { rows } = await db(
    `SELECT u.uid, u.phone, u.email, u.first_name, u.last_name, u.is_super_admin,
            u.suspended, u.suspension_reason, u.suspended_until, u.suspended_permanent,
            u.reputation_negative_points, u.email_verified, u.totp_enabled,
            u.email_otp_enabled, u.created_at,
            u.driver_requested, u.driver_requested_at,
            COALESCE(businesses.items, '[]') AS businesses,
            drivers.active AS driver_active,
            drivers.is_available AS driver_available,
            drivers.base_latitude AS driver_base_latitude,
            drivers.base_longitude AS driver_base_longitude,
            drivers.level AS driver_level,
            drivers.rating_average AS driver_rating_average,
            drivers.rating_count AS driver_rating_count,
            drivers.level_points AS driver_level_points
     FROM users u
     LEFT JOIN LATERAL (
       SELECT json_agg(json_build_object('id', b.id, 'name', b.name, 'slug', b.slug, 'role', m.role)
                       ORDER BY b.name) AS items
       FROM business_members m
       JOIN businesses b ON b.id = m.business_id
       WHERE m.user_id = u.uid
     ) businesses ON true
     LEFT JOIN drivers ON drivers.user_id = u.uid
     ${where}
     ORDER BY u.created_at DESC
     LIMIT 200`,
    values
  );
  return rows;
}

async function dashboardSummary(db) {
  const { rows } = await db(
    `SELECT COUNT(*)::int AS total_users,
            COUNT(*) FILTER (WHERE u.driver_requested = true AND d.user_id IS NULL)::int
              AS driver_requests
     FROM users u
     LEFT JOIN drivers d ON d.user_id = u.uid`
  );
  return rows[0];
}

async function listRecent(db, limit = 5) {
  const { rows } = await db(
    `SELECT uid, phone, email, first_name, last_name, is_super_admin, email_verified, created_at
     FROM users
     ORDER BY created_at DESC
     LIMIT $1`,
    [limit]
  );
  return rows;
}

async function listDriverRequests(db, limit = 5) {
  const { rows } = await db(
    `SELECT u.uid, u.phone, u.email, u.first_name, u.last_name, u.driver_requested_at
     FROM users u
     LEFT JOIN drivers d ON d.user_id = u.uid
     WHERE u.driver_requested = true AND d.user_id IS NULL
     ORDER BY u.driver_requested_at DESC NULLS LAST
     LIMIT $1`,
    [limit]
  );
  return rows;
}

async function setTotp(db, uid, { secret, enabled }) {
  const setClauses = [];
  const values = [];
  let i = 1;
  if (secret !== undefined) {
    setClauses.push(`totp_secret = $${i++}`);
    values.push(secret);
  }
  if (enabled !== undefined) {
    setClauses.push(`totp_enabled = $${i++}`);
    values.push(enabled === true);
  }
  if (!setClauses.length) return findByUid(db, uid);
  values.push(uid);
  const { rows } = await db(
    `UPDATE users SET ${setClauses.join(", ")} WHERE uid = $${i} RETURNING *`,
    values
  );
  return rows[0] || null;
}

async function setEmailOtp(db, uid, enabled) {
  const { rows } = await db(
    "UPDATE users SET email_otp_enabled = $1 WHERE uid = $2 RETURNING *",
    [enabled === true, uid]
  );
  return rows[0] || null;
}

async function setSuperAdmin(db, uid, value) {
  const { rows } = await db(
    "UPDATE users SET is_super_admin = $1 WHERE uid = $2 RETURNING *",
    [value === true, uid]
  );
  return rows[0] || null;
}

async function addReputationPoints(db, uid, points, level) {
  const { rows } = await db(
    `UPDATE users
     SET reputation_points = reputation_points + $1,
         reputation_level = $2
     WHERE uid = $3
     RETURNING reputation_points, reputation_level`,
    [points, level, uid]
  );
  return rows[0] || null;
}

async function setSuspension(db, uid, { suspended, reason, until, permanent, negativePoints }) {
  const { rows } = await db(
    `UPDATE users
     SET suspended = $1,
         suspension_reason = $2,
         suspended_until = $3,
         suspended_permanent = $4,
         reputation_negative_points = $5
     WHERE uid = $6
     RETURNING *`,
    [
      suspended === true,
      reason ?? null,
      until ?? null,
      permanent === true,
      Math.max(0, Math.floor(Number(negativePoints) || 0)),
      uid,
    ]
  );
  return rows[0] || null;
}

async function setAccountSuspension(db, uid, { suspended, reason, until, permanent }) {
  const { rows } = await db(
    `UPDATE users
     SET suspended = $1,
         suspension_reason = $2,
         suspended_until = $3,
         suspended_permanent = $4
     WHERE uid = $5
     RETURNING *`,
    [suspended === true, reason ?? null, until ?? null, permanent === true, uid]
  );
  return rows[0] || null;
}

async function setDriverRequested(db, uid, requested) {
  const { rows } = await db(
    `UPDATE users
     SET driver_requested = $1,
         driver_requested_at = CASE WHEN $1 THEN now() ELSE NULL END
     WHERE uid = $2
     RETURNING *`,
    [requested === true, uid]
  );
  return rows[0] || null;
}

export {
  findByUid,
  findByPhone,
  findByEmail,
  create,
  setEmailVerified,
  updatePassword,
  listAll,
  dashboardSummary,
  listRecent,
  listDriverRequests,
  setTotp,
  setEmailOtp,
  setSuperAdmin,
  addReputationPoints,
  setSuspension,
  setAccountSuspension,
  setDriverRequested,
};
export default {
  findByUid,
  findByPhone,
  findByEmail,
  create,
  setEmailVerified,
  updatePassword,
  listAll,
  dashboardSummary,
  listRecent,
  listDriverRequests,
  setTotp,
  setEmailOtp,
  setSuperAdmin,
  addReputationPoints,
  setSuspension,
  setAccountSuspension,
  setDriverRequested,
};
