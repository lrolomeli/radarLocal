const PRODUCT_FIELDS = [
  "category_id",
  "name",
  "description",
  "sku",
  "price",
  "public_price",
  "unit_key",
  "image",
  "images",
  "available",
  "is_featured",
  "catalog_id",
  "stock",
];

const JSONB_FIELDS = new Set(["images"]);

const serialize = (key, value) =>
  JSONB_FIELDS.has(key) && value !== null && typeof value !== "string" ? JSON.stringify(value) : value;

async function findAll(db, businessId, { search, categoryId, availableOnly, featuredOnly } = {}) {
  const clauses = ["p.business_id = $1"];
  const values = [businessId];
  let i = 2;
  if (search) {
    clauses.push(`(p.name ILIKE $${i} OR p.description ILIKE $${i})`);
    values.push(`%${search}%`);
    i++;
  }
  if (categoryId) {
    clauses.push(`p.category_id = $${i++}`);
    values.push(categoryId);
  }
  if (availableOnly) clauses.push("p.available = true");
  if (featuredOnly) clauses.push("p.is_featured = true");

  const { rows } = await db(
    `SELECT p.*, c.name AS category_name
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE ${clauses.join(" AND ")}
     ORDER BY p.is_featured DESC, p.name`,
    values
  );
  return rows;
}

async function findById(db, id, businessId) {
  const { rows } = await db(
    "SELECT * FROM products WHERE id = $1 AND business_id = $2",
    [id, businessId]
  );
  return rows[0] || null;
}

async function create(db, businessId, data) {
  const fields = ["business_id"];
  const values = [businessId];
  for (const key of PRODUCT_FIELDS) {
    if (data[key] !== undefined) {
      fields.push(key);
      values.push(serialize(key, data[key]));
    }
  }
  const placeholders = fields.map((_, idx) => `$${idx + 1}`).join(", ");
  const { rows } = await db(
    `INSERT INTO products (${fields.join(", ")}) VALUES (${placeholders}) RETURNING *`,
    values
  );
  return rows[0];
}

async function update(db, id, businessId, fields) {
  const setClauses = [];
  const values = [];
  let i = 1;
  for (const key of PRODUCT_FIELDS) {
    if (fields[key] !== undefined) {
      setClauses.push(`${key} = $${i++}`);
      values.push(serialize(key, fields[key]));
    }
  }
  if (!setClauses.length) return findById(db, id, businessId);
  values.push(id, businessId);
  const { rows } = await db(
    `UPDATE products SET ${setClauses.join(", ")}
     WHERE id = $${i++} AND business_id = $${i} RETURNING *`,
    values
  );
  return rows[0] || null;
}

async function remove(db, id, businessId) {
  const { rows } = await db(
    "DELETE FROM products WHERE id = $1 AND business_id = $2 RETURNING *",
    [id, businessId]
  );
  return rows[0] || null;
}

async function bulkSetAvailability(db, businessId, ids, available) {
  const { rows } = await db(
    "UPDATE products SET available = $1 WHERE business_id = $2 AND id = ANY($3::int[]) RETURNING id",
    [available, businessId, ids]
  );
  return rows.length;
}

async function bulkDelete(db, businessId, ids) {
  const { rows } = await db(
    "DELETE FROM products WHERE business_id = $1 AND id = ANY($2::int[]) RETURNING id",
    [businessId, ids]
  );
  return rows.length;
}

async function recomputePublicPrices(db, rate) {
  const parsed = Number(rate);
  const percent = Number.isFinite(parsed) && parsed >= 0 ? parsed : 5;
  const { rowCount } = await db(
    `UPDATE products
     SET public_price = CEIL(ROUND(price * (1 + $1::numeric / 100), 6))`,
    [percent]
  );
  return rowCount;
}

async function listCatalogIds(db, businessId) {
  const { rows } = await db(
    "SELECT catalog_id FROM products WHERE business_id = $1 AND catalog_id IS NOT NULL",
    [businessId]
  );
  return new Set(rows.map((r) => r.catalog_id));
}

async function decrementStock(q, businessId, id, quantity) {
  const { rows } = await q(
    `UPDATE products
     SET stock = stock - $1
     WHERE id = $2 AND business_id = $3 AND stock IS NOT NULL AND stock >= $1
     RETURNING id`,
    [quantity, id, businessId]
  );
  return rows.length > 0;
}

async function restoreStock(q, id, quantity) {
  const { rows } = await q(
    "UPDATE products SET stock = stock + $1 WHERE id = $2 AND stock IS NOT NULL RETURNING id",
    [quantity, id]
  );
  return rows.length > 0;
}

export {
  findAll,
  findById,
  create,
  update,
  remove,
  bulkSetAvailability,
  bulkDelete,
  listCatalogIds,
  recomputePublicPrices,
  decrementStock,
  restoreStock,
};
export default {
  findAll,
  findById,
  create,
  update,
  remove,
  bulkSetAvailability,
  bulkDelete,
  listCatalogIds,
  recomputePublicPrices,
  decrementStock,
  restoreStock,
};
