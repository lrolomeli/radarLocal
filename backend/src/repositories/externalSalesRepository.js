const CHANNELS = ["whatsapp", "phone", "instagram", "facebook", "other"];

const addFilters = (values, filters = {}) => {
  const clauses = [];
  let i = 1;
  if (filters.from) {
    values.push(filters.from);
    clauses.push(`es.sale_date >= $${i++}::date`);
  }
  if (filters.to) {
    values.push(filters.to);
    clauses.push(`es.sale_date < ($${i++}::date + interval '1 day')`);
  }
  if (filters.businessId) {
    values.push(filters.businessId);
    clauses.push(`es.business_id = $${i++}`);
  }
  if (filters.channel) {
    values.push(filters.channel);
    clauses.push(`es.channel = $${i++}`);
  }
  if (filters.q) {
    values.push(`%${filters.q}%`);
    clauses.push(`(
      COALESCE(es.description, '') ILIKE $${i}
      OR COALESCE(es.customer_name, '') ILIKE $${i}
      OR COALESCE(es.customer_phone, '') ILIKE $${i}
      OR COALESCE(es.reference, '') ILIKE $${i}
      OR COALESCE(b.name, '') ILIKE $${i}
    )`);
    i += 1;
  }
  return { where: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "", nextIndex: i };
};

const SELECT = `
  SELECT es.*,
         b.name AS business_name,
         b.slug AS business_slug
  FROM external_sales es
  LEFT JOIN businesses b ON b.id = es.business_id
`;

async function list(db, filters = {}, { limit = 50, offset = 0 } = {}) {
  const values = [];
  const { where } = addFilters(values, filters);
  values.push(limit, offset);
  const { rows } = await db(
    `${SELECT}
     ${where}
     ORDER BY es.sale_date DESC, es.id DESC
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );
  return rows;
}

async function count(db, filters = {}) {
  const values = [];
  const { where } = addFilters(values, filters);
  const { rows } = await db(
    `SELECT COUNT(*)::int AS total
     FROM external_sales es
     LEFT JOIN businesses b ON b.id = es.business_id
     ${where}`,
    values
  );
  return Number(rows[0]?.total) || 0;
}

async function summary(db, filters = {}) {
  const values = [];
  const { where } = addFilters(values, filters);
  const { rows } = await db(
    `SELECT COUNT(*)::int AS sales_count,
            COALESCE(SUM(es.amount), 0)::numeric AS revenue,
            COALESCE(SUM(es.cost), 0)::numeric AS cost,
            COALESCE(SUM(es.amount - es.cost), 0)::numeric AS gross_margin
     FROM external_sales es
     LEFT JOIN businesses b ON b.id = es.business_id
     ${where}`,
    values
  );
  const row = rows[0] || {};
  return {
    sales_count: Number(row.sales_count) || 0,
    revenue: Number(row.revenue) || 0,
    cost: Number(row.cost) || 0,
    gross_margin: Number(row.gross_margin) || 0,
  };
}

async function findById(db, id) {
  const { rows } = await db(`${SELECT} WHERE es.id = $1`, [id]);
  return rows[0] || null;
}

async function create(db, data) {
  const { rows } = await db(
    `INSERT INTO external_sales
       (business_id, channel, sale_date, amount, cost, items_count, customer_name,
        customer_phone, description, notes, reference, source, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
     RETURNING *`,
    [
      data.business_id || null,
      data.channel || "whatsapp",
      data.sale_date,
      data.amount,
      data.cost || 0,
      data.items_count ?? null,
      data.customer_name || null,
      data.customer_phone || null,
      data.description || null,
      data.notes || null,
      data.reference || null,
      data.source || "manual",
      data.created_by || null,
    ]
  );
  return rows[0];
}

async function update(db, id, data) {
  const { rows } = await db(
    `UPDATE external_sales
     SET business_id = $1,
         channel = $2,
         sale_date = $3,
         amount = $4,
         cost = $5,
         items_count = $6,
         customer_name = $7,
         customer_phone = $8,
         description = $9,
         notes = $10,
         reference = $11,
         updated_at = now()
     WHERE id = $12
     RETURNING *`,
    [
      data.business_id || null,
      data.channel || "whatsapp",
      data.sale_date,
      data.amount,
      data.cost || 0,
      data.items_count ?? null,
      data.customer_name || null,
      data.customer_phone || null,
      data.description || null,
      data.notes || null,
      data.reference || null,
      id,
    ]
  );
  return rows[0] || null;
}

async function remove(db, id) {
  const { rows } = await db("DELETE FROM external_sales WHERE id = $1 RETURNING id", [id]);
  return rows[0] || null;
}

async function bulkInsert(transaction, rows) {
  let inserted = 0;
  for (const row of rows) {
    await transaction(
      `INSERT INTO external_sales
         (business_id, channel, sale_date, amount, cost, items_count, customer_name,
          customer_phone, description, notes, reference, source, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'csv', $12)`,
      [
        row.business_id || null,
        row.channel || "whatsapp",
        row.sale_date,
        row.amount,
        row.cost || 0,
        row.items_count ?? null,
        row.customer_name || null,
        row.customer_phone || null,
        row.description || null,
        row.notes || null,
        row.reference || null,
        row.created_by || null,
      ]
    );
    inserted += 1;
  }
  return inserted;
}

export { CHANNELS, list, count, summary, findById, create, update, remove, bulkInsert };
export default { CHANNELS, list, count, summary, findById, create, update, remove, bulkInsert };
