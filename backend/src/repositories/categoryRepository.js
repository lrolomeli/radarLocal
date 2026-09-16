async function findAll(db, businessId) {
  const { rows } = await db(
    `SELECT c.id, c.name, COUNT(p.id)::int AS products_count
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id
     WHERE c.business_id = $1
     GROUP BY c.id
     ORDER BY c.name`,
    [businessId]
  );
  return rows;
}

async function findById(db, id, businessId) {
  const { rows } = await db(
    "SELECT * FROM categories WHERE id = $1 AND business_id = $2",
    [id, businessId]
  );
  return rows[0] || null;
}

async function findByName(db, businessId, name) {
  const { rows } = await db(
    "SELECT * FROM categories WHERE business_id = $1 AND lower(name) = lower($2) LIMIT 1",
    [businessId, name]
  );
  return rows[0] || null;
}

async function create(db, businessId, name) {
  const { rows } = await db(
    "INSERT INTO categories (business_id, name) VALUES ($1, $2) RETURNING *",
    [businessId, name]
  );
  return rows[0];
}

async function ensure(db, businessId, name) {
  const clean = String(name || "").trim();
  if (!clean) return null;
  const existing = await findByName(db, businessId, clean);
  if (existing) return existing;
  return create(db, businessId, clean);
}

async function rename(db, id, businessId, name) {
  const { rows } = await db(
    "UPDATE categories SET name = $1 WHERE id = $2 AND business_id = $3 RETURNING *",
    [name, id, businessId]
  );
  return rows[0] || null;
}

async function remove(db, id, businessId) {
  const existing = await findById(db, id, businessId);
  if (!existing) return null;
  await db("UPDATE products SET category_id = NULL WHERE category_id = $1", [id]);
  await db("DELETE FROM categories WHERE id = $1 AND business_id = $2", [id, businessId]);
  return { deleted: true };
}

export { findAll, findById, findByName, create, ensure, rename, remove };
export default { findAll, findById, findByName, create, ensure, rename, remove };
