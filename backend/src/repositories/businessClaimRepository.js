const PUBLIC_COLUMNS = `
  c.id, c.business_id, c.user_id, c.claimant_name, c.phone, c.email, c.relationship,
  c.message, c.status, c.rejection_reason, c.acceptance_id, c.reviewed_by, c.reviewed_at,
  c.created_at
`;

async function create(db, claim) {
  const {
    businessId,
    userId = null,
    claimantName,
    phone,
    email = null,
    relationship = "owner",
    message = null,
    acceptanceId = null,
  } = claim;

  const { rows } = await db(
    `INSERT INTO business_claims
       (business_id, user_id, claimant_name, phone, email, relationship, message, acceptance_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [businessId, userId, claimantName, phone, email, relationship, message, acceptanceId]
  );
  return rows[0];
}

async function findPendingByBusiness(db, businessId) {
  const { rows } = await db(
    `SELECT ${PUBLIC_COLUMNS} FROM business_claims c
     WHERE c.business_id = $1 AND c.status = 'pending'
     LIMIT 1`,
    [businessId]
  );
  return rows[0] || null;
}

async function findById(db, id) {
  const { rows } = await db(
    `SELECT ${PUBLIC_COLUMNS} FROM business_claims c WHERE c.id = $1`,
    [id]
  );
  return rows[0] || null;
}

async function listByBusiness(db, businessId) {
  const { rows } = await db(
    `SELECT ${PUBLIC_COLUMNS} FROM business_claims c
     WHERE c.business_id = $1
     ORDER BY c.created_at DESC`,
    [businessId]
  );
  return rows;
}

async function list(db, { status = null, limit = 100 } = {}) {
  const { rows } = await db(
    `SELECT ${PUBLIC_COLUMNS},
            b.name AS business_name, b.slug AS business_slug, b.logo AS business_logo,
            b.consent_status AS business_consent_status,
            u.first_name AS user_first_name, u.last_name AS user_last_name,
            u.email AS user_email, u.phone AS user_phone,
            r.first_name AS reviewer_first_name, r.last_name AS reviewer_last_name
     FROM business_claims c
     JOIN businesses b ON b.id = c.business_id
     LEFT JOIN users u ON u.uid = c.user_id
     LEFT JOIN users r ON r.uid = c.reviewed_by
     WHERE ($1::text IS NULL OR c.status = $1)
     ORDER BY c.created_at DESC
     LIMIT $2`,
    [status, limit]
  );
  return rows;
}

async function approve(db, id, reviewerUid) {
  const { rows } = await db(
    `UPDATE business_claims
     SET status = 'approved', reviewed_by = $2, reviewed_at = now()
     WHERE id = $1 AND status = 'pending'
     RETURNING *`,
    [id, reviewerUid]
  );
  return rows[0] || null;
}

async function reject(db, id, reviewerUid, reason) {
  const { rows } = await db(
    `UPDATE business_claims
     SET status = 'rejected', rejection_reason = $3, reviewed_by = $2, reviewed_at = now()
     WHERE id = $1 AND status = 'pending'
     RETURNING *`,
    [id, reviewerUid, reason]
  );
  return rows[0] || null;
}

export {
  create,
  findPendingByBusiness,
  findById,
  listByBusiness,
  list,
  approve,
  reject,
};
export default {
  create,
  findPendingByBusiness,
  findById,
  listByBusiness,
  list,
  approve,
  reject,
};
