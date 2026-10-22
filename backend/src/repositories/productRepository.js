const PRODUCT_FIELDS = [
  "category_id",
  "name",
  "description",
  "sku",
  "price",
  "unit_key",
  "image",
  "images",
  "available",
  "is_featured",
  "catalog_id",
  "stock",
  "display_order",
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
     ORDER BY p.display_order, p.id`,
    values
  );
  return attachOptions(db, rows);
}

async function findOptionsByProductId(db, productId) {
  const { rows: types } = await db(
    "SELECT id, name, sort_order FROM product_option_types WHERE product_id = $1 ORDER BY sort_order, id",
    [productId]
  );
  if (!types.length) return [];
  const typeIds = types.map((t) => t.id);
  const { rows: values } = await db(
    "SELECT id, option_type_id, name FROM product_option_values WHERE option_type_id = ANY($1::int[]) ORDER BY sort_order, id",
    [typeIds]
  );
  const valuesByType = {};
  for (const v of values) {
    if (!valuesByType[v.option_type_id]) valuesByType[v.option_type_id] = [];
    valuesByType[v.option_type_id].push({ id: v.id, name: v.name });
  }
  return types.map((t) => ({ id: t.id, name: t.name, values: valuesByType[t.id] || [] }));
}

async function attachOptions(db, products) {
  if (!products.length) return products;
  try {
    const ids = products.map((p) => p.id);
    const { rows: types } = await db(
      "SELECT id, product_id, name FROM product_option_types WHERE product_id = ANY($1::int[]) ORDER BY sort_order, id",
      [ids]
    );
    if (!types.length) return products.map((p) => ({ ...p, options: [] }));
    const typeIds = types.map((t) => t.id);
    const { rows: values } = await db(
      "SELECT id, option_type_id, name FROM product_option_values WHERE option_type_id = ANY($1::int[]) ORDER BY sort_order, id",
      [typeIds]
    );
    const valuesByType = {};
    for (const v of values) {
      if (!valuesByType[v.option_type_id]) valuesByType[v.option_type_id] = [];
      valuesByType[v.option_type_id].push({ id: v.id, name: v.name });
    }
    const typesByProduct = {};
    for (const t of types) {
      if (!typesByProduct[t.product_id]) typesByProduct[t.product_id] = [];
      typesByProduct[t.product_id].push({
        id: t.id,
        name: t.name,
        values: valuesByType[t.id] || [],
      });
    }
    return products.map((p) => ({ ...p, options: typesByProduct[p.id] || [] }));
  } catch {
    return products.map((p) => ({ ...p, options: [] }));
  }
}

async function attachGroupingIds(db, products) {
  if (!products.length) return products;
  try {
    const ids = products.map((p) => p.id);
    const { rows } = await db(
      "SELECT product_id, grouping_id FROM grouping_products WHERE product_id = ANY($1::int[])",
      [ids]
    );
    const byProduct = {};
    for (const row of rows) {
      if (!byProduct[row.product_id]) byProduct[row.product_id] = [];
      byProduct[row.product_id].push(row.grouping_id);
    }
    return products.map((p) => ({ ...p, grouping_ids: byProduct[p.id] || [] }));
  } catch {
    return products.map((p) => ({ ...p, grouping_ids: [] }));
  }
}

async function replaceOptions(db, productId, options) {
  await db("DELETE FROM product_option_types WHERE product_id = $1", [productId]);
  if (!Array.isArray(options) || !options.length) return;
  let typeOrder = 0;
  for (const opt of options) {
    const name = String(opt?.name ?? "").trim();
    const values = Array.isArray(opt?.values) ? opt.values : [];
    const cleanValues = values
      .map((v) => (typeof v === "string" ? v : v?.name))
      .map((v) => String(v ?? "").trim())
      .filter(Boolean);
    if (!name || !cleanValues.length) continue;
    const { rows } = await db(
      "INSERT INTO product_option_types (product_id, name, sort_order) VALUES ($1, $2, $3) RETURNING id",
      [productId, name, typeOrder++]
    );
    const typeId = rows[0].id;
    let valueOrder = 0;
    for (const value of cleanValues) {
      await db(
        "INSERT INTO product_option_values (option_type_id, name, sort_order) VALUES ($1, $2, $3)",
        [typeId, value, valueOrder++]
      );
    }
  }
}

async function findById(db, id, businessId) {
  const { rows } = await db(
    "SELECT * FROM products WHERE id = $1 AND business_id = $2",
    [id, businessId]
  );
  return rows[0] || null;
}

async function create(db, businessId, data) {
  let displayOrder = data.display_order;
  if (displayOrder === undefined) {
    const { rows } = await db(
      "SELECT COALESCE(MAX(display_order), -1) + 1 AS next FROM products WHERE business_id = $1",
      [businessId]
    );
    displayOrder = rows[0].next;
  }
  const payload = { ...data, display_order: displayOrder };
  const fields = ["business_id"];
  const values = [businessId];
  for (const key of PRODUCT_FIELDS) {
    if (payload[key] !== undefined) {
      fields.push(key);
      values.push(serialize(key, payload[key]));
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

async function reorder(db, businessId, ids) {
  const { rows } = await db(
    "SELECT id FROM products WHERE business_id = $1 ORDER BY display_order, id",
    [businessId]
  );
  const valid = new Set(rows.map((row) => row.id));
  const seen = new Set();
  const ordered = [];
  for (const raw of ids) {
    const id = Number(raw);
    if (!Number.isInteger(id) || !valid.has(id) || seen.has(id)) return { error: "invalid_ids" };
    seen.add(id);
    ordered.push(id);
  }
  for (const row of rows) {
    if (!seen.has(row.id)) ordered.push(row.id);
  }
  for (let index = 0; index < ordered.length; index++) {
    await db(
      "UPDATE products SET display_order = $1 WHERE id = $2 AND business_id = $3",
      [index, ordered[index], businessId]
    );
  }
  return { count: ordered.length };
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
  reorder,
  remove,
  bulkSetAvailability,
  bulkDelete,
  listCatalogIds,
  decrementStock,
  restoreStock,
  findOptionsByProductId,
  attachOptions,
  attachGroupingIds,
  replaceOptions,
};
export default {
  findAll,
  findById,
  create,
  update,
  reorder,
  remove,
  bulkSetAvailability,
  bulkDelete,
  listCatalogIds,
  decrementStock,
  restoreStock,
  findOptionsByProductId,
  attachOptions,
  attachGroupingIds,
  replaceOptions,
};
