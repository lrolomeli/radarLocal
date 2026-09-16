const CATALOG_FIELDS = ["name", "description", "category_name", "unit_key", "image", "suggested_price", "active"];

async function findAll(db, { activeOnly = false, search, category } = {}) {
  const clauses = [];
  const values = [];
  let i = 1;
  if (activeOnly) clauses.push("active = true");
  if (search) {
    clauses.push(`name ILIKE $${i++}`);
    values.push(`%${search}%`);
  }
  if (category) {
    clauses.push(`category_name = $${i++}`);
    values.push(category);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const { rows } = await db(
    `SELECT * FROM catalog_products ${where} ORDER BY category_name NULLS LAST, name`,
    values
  );
  return rows;
}

async function findById(db, id) {
  const { rows } = await db("SELECT * FROM catalog_products WHERE id = $1", [id]);
  return rows[0] || null;
}

async function create(db, data) {
  const fields = [];
  const values = [];
  for (const key of CATALOG_FIELDS) {
    if (data[key] !== undefined) {
      fields.push(key);
      values.push(data[key]);
    }
  }
  const placeholders = fields.map((_, idx) => `$${idx + 1}`).join(", ");
  const { rows } = await db(
    `INSERT INTO catalog_products (${fields.join(", ")}) VALUES (${placeholders}) RETURNING *`,
    values
  );
  return rows[0];
}

async function update(db, id, fields) {
  const setClauses = [];
  const values = [];
  let i = 1;
  for (const key of CATALOG_FIELDS) {
    if (fields[key] !== undefined) {
      setClauses.push(`${key} = $${i++}`);
      values.push(fields[key]);
    }
  }
  if (!setClauses.length) return findById(db, id);
  values.push(id);
  const { rows } = await db(
    `UPDATE catalog_products SET ${setClauses.join(", ")} WHERE id = $${i} RETURNING *`,
    values
  );
  return rows[0] || null;
}

async function remove(db, id) {
  const { rows } = await db("DELETE FROM catalog_products WHERE id = $1 RETURNING *", [id]);
  return rows[0] || null;
}

async function findByName(db, name) {
  const { rows } = await db("SELECT id FROM catalog_products WHERE lower(name) = lower($1) LIMIT 1", [name]);
  return rows[0] || null;
}

async function listCategories(db) {
  const { rows } = await db(
    "SELECT DISTINCT category_name FROM catalog_products WHERE category_name IS NOT NULL AND category_name <> '' ORDER BY category_name"
  );
  return rows.map((r) => r.category_name);
}

export { findAll, findById, create, update, remove, findByName, listCategories };
export default { findAll, findById, create, update, remove, findByName, listCategories };