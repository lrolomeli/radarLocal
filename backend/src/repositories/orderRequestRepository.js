const ORDER_REQUEST_SELECT = `
  SELECT r.*,
         b.name AS business_name, b.slug AS business_slug, b.logo AS business_logo,
         u.first_name AS client_first_name, u.last_name AS client_last_name,
         u.phone AS client_phone, u.email AS client_email,
         h.first_name AS handled_first_name, h.last_name AS handled_last_name
  FROM order_requests r
  LEFT JOIN businesses b ON b.id = r.business_id
  LEFT JOIN users u ON u.uid = r.user_id
  LEFT JOIN users h ON h.uid = r.handled_by
`;

function buildFilters({ status, businessId, q } = {}) {
  const clauses = [];
  const values = [];
  let i = 1;

  if (status) {
    clauses.push(`r.status = $${i++}`);
    values.push(status);
  }
  if (businessId) {
    clauses.push(`r.business_id = $${i++}`);
    values.push(businessId);
  }
  if (q) {
    clauses.push(`(
      r.request_number ILIKE $${i}
      OR r.message ILIKE $${i}
      OR b.name ILIKE $${i}
      OR u.first_name ILIKE $${i}
      OR u.last_name ILIKE $${i}
      OR u.phone ILIKE $${i}
    )`);
    values.push(`%${q}%`);
    i++;
  }

  return { clauses, values, nextIndex: i };
}

async function createRequest(q, data) {
  const { rows } = await q(
    `INSERT INTO order_requests
       (request_number, user_id, business_id, message, contact_phone)
     VALUES
       ('SOL-' || lpad(nextval('order_request_number_seq')::text, 6, '0'), $1, $2, $3, $4)
     RETURNING *`,
    [data.user_id, data.business_id, data.message, data.contact_phone || null]
  );
  return rows[0];
}

async function findById(db, id) {
  const { rows } = await db(`${ORDER_REQUEST_SELECT} WHERE r.id = $1`, [id]);
  return rows[0] || null;
}

async function findByUser(db, userId) {
  const { rows } = await db(
    `${ORDER_REQUEST_SELECT} WHERE r.user_id = $1 ORDER BY r.created_at DESC`,
    [userId]
  );
  return rows;
}

async function findByBusiness(db, businessId, { status } = {}) {
  const filters = buildFilters({ status, businessId });
  const where = filters.clauses.length ? `WHERE ${filters.clauses.join(" AND ")}` : "";
  const { rows } = await db(
    `${ORDER_REQUEST_SELECT} ${where} ORDER BY r.created_at DESC`,
    filters.values
  );
  return rows;
}

async function findForSuper(db, { status, businessId, q, limit = 20, offset = 0 } = {}) {
  const filters = buildFilters({ status, businessId, q });
  const where = filters.clauses.length ? `WHERE ${filters.clauses.join(" AND ")}` : "";
  const values = [...filters.values, limit, offset];
  const { rows } = await db(
    `${ORDER_REQUEST_SELECT} ${where}
     ORDER BY r.created_at DESC, r.id DESC
     LIMIT $${filters.nextIndex} OFFSET $${filters.nextIndex + 1}`,
    values
  );
  return rows;
}

async function countForSuper(db, { status, businessId, q } = {}) {
  const filters = buildFilters({ status, businessId, q });
  const where = filters.clauses.length ? `WHERE ${filters.clauses.join(" AND ")}` : "";
  const { rows } = await db(
    `SELECT COUNT(*)::int AS total
     FROM order_requests r
     LEFT JOIN businesses b ON b.id = r.business_id
     LEFT JOIN users u ON u.uid = r.user_id
     ${where}`,
    filters.values
  );
  return Number(rows[0]?.total) || 0;
}

async function countPendingForBusiness(db, businessId) {
  const { rows } = await db(
    "SELECT COUNT(*)::int AS total FROM order_requests WHERE business_id = $1 AND status = 'pending'",
    [businessId]
  );
  return Number(rows[0]?.total) || 0;
}

async function countPendingForSuper(db) {
  const { rows } = await db(
    "SELECT COUNT(*)::int AS total FROM order_requests WHERE status = 'pending'"
  );
  return Number(rows[0]?.total) || 0;
}

async function countRecentByUser(db, userId, minutes = 60) {
  const { rows } = await db(
    `SELECT COUNT(*)::int AS total
     FROM order_requests
     WHERE user_id = $1 AND created_at >= now() - ($2::int * interval '1 minute')`,
    [userId, minutes]
  );
  return Number(rows[0]?.total) || 0;
}

async function updateStatus(q, id, { status, internalNote, handledBy, handledAt = null }) {
  const { rows } = await q(
    `UPDATE order_requests
     SET status = $1,
         internal_note = $2,
         handled_by = $3,
         handled_at = $4,
         updated_at = now()
     WHERE id = $5
     RETURNING *`,
    [status, internalNote ?? null, handledBy ?? null, handledAt, id]
  );
  return rows[0] || null;
}

export {
  createRequest,
  findById,
  findByUser,
  findByBusiness,
  findForSuper,
  countForSuper,
  countPendingForBusiness,
  countPendingForSuper,
  countRecentByUser,
  updateStatus,
};
export default {
  createRequest,
  findById,
  findByUser,
  findByBusiness,
  findForSuper,
  countForSuper,
  countPendingForBusiness,
  countPendingForSuper,
  countRecentByUser,
  updateStatus,
};
