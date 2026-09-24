async function create(db, { orderId, driverId, customerId, reason, evidenceUrls = [] }) {
  const { rows } = await db(
    `INSERT INTO fraud_reports (order_id, driver_id, customer_id, reason, evidence_urls)
     VALUES ($1, $2, $3, $4, $5::jsonb)
     RETURNING *`,
    [orderId, driverId, customerId, reason, JSON.stringify(evidenceUrls)]
  );
  return rows[0] || null;
}

const REPORT_SELECT = `
  SELECT fr.*,
         o.order_number, o.delivery_code, o.status AS order_status, o.total AS order_total,
         d.first_name AS driver_first_name, d.last_name AS driver_last_name,
         c.first_name AS customer_first_name, c.last_name AS customer_last_name, c.email AS customer_email
  FROM fraud_reports fr
  JOIN orders o ON o.id = fr.order_id
  LEFT JOIN users d ON d.uid = fr.driver_id
  LEFT JOIN users c ON c.uid = fr.customer_id
`;

async function findById(db, id) {
  const { rows } = await db(`${REPORT_SELECT} WHERE fr.id = $1`, [id]);
  return rows[0] || null;
}

async function findByOrder(db, orderId) {
  const { rows } = await db("SELECT * FROM fraud_reports WHERE order_id = $1", [orderId]);
  return rows[0] || null;
}

async function listByDriver(db, driverId) {
  const { rows } = await db(
    `${REPORT_SELECT} WHERE fr.driver_id = $1 ORDER BY fr.created_at DESC`,
    [driverId]
  );
  return rows;
}

async function listExpiredPending(db, days) {
  const { rows } = await db(
    `SELECT * FROM fraud_reports
     WHERE status = 'pending_return'
       AND created_at < now() - make_interval(days => $1::int)`,
    [days]
  );
  return rows;
}

async function listActiveByCustomer(db, customerId) {
  const { rows } = await db(
    `SELECT * FROM fraud_reports
     WHERE customer_id = $1 AND status = 'completed'
     ORDER BY completed_at ASC`,
    [customerId]
  );
  return rows;
}

async function complete(db, id, driverPayout) {
  const { rows } = await db(
    `UPDATE fraud_reports
     SET status = 'completed', completed_at = now(), driver_payout = $2
     WHERE id = $1 AND status = 'pending_return'
     RETURNING *`,
    [id, driverPayout]
  );
  return rows[0] || null;
}

async function fail(db, id) {
  const { rows } = await db(
    `UPDATE fraud_reports
     SET status = 'failed', failed_at = now()
     WHERE id = $1 AND status = 'pending_return'
     RETURNING *`,
    [id]
  );
  return rows[0] || null;
}

export {
  create,
  findById,
  findByOrder,
  listByDriver,
  listExpiredPending,
  listActiveByCustomer,
  complete,
  fail,
};
export default {
  create,
  findById,
  findByOrder,
  listByDriver,
  listExpiredPending,
  listActiveByCustomer,
  complete,
  fail,
};
