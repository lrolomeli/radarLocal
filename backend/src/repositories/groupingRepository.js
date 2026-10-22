async function findAllWithProductCount(db, businessId) {
  const { rows } = await db(
    `SELECT g.*, COUNT(gp.product_id)::int AS product_count
     FROM groupings g
     LEFT JOIN grouping_products gp ON gp.grouping_id = g.id
     WHERE g.business_id = $1
     GROUP BY g.id
     ORDER BY g.name`,
    [businessId]
  );
  return rows;
}

async function findById(db, id, businessId) {
  const { rows } = await db(
    "SELECT * FROM groupings WHERE id = $1 AND business_id = $2",
    [id, businessId]
  );
  return rows[0] || null;
}

async function create(db, businessId, { name, image }) {
  const { rows } = await db(
    "INSERT INTO groupings (business_id, name, image) VALUES ($1, $2, $3) RETURNING *",
    [businessId, name, image || null]
  );
  return rows[0];
}

async function updateDetails(db, id, businessId, fields) {
  const setClauses = [];
  const values = [];
  let i = 1;
  if (fields.name !== undefined) {
    setClauses.push(`name = $${i++}`);
    values.push(fields.name);
  }
  if (fields.image !== undefined) {
    setClauses.push(`image = $${i++}`);
    values.push(fields.image);
  }
  if (!setClauses.length) return findById(db, id, businessId);
  setClauses.push("updated_at = now()");
  values.push(id, businessId);
  const { rows } = await db(
    `UPDATE groupings SET ${setClauses.join(", ")} WHERE id = $${i++} AND business_id = $${i} RETURNING *`,
    values
  );
  return rows[0] || null;
}

async function remove(db, id, businessId) {
  const { rows } = await db(
    "DELETE FROM groupings WHERE id = $1 AND business_id = $2 RETURNING *",
    [id, businessId]
  );
  return rows[0] || null;
}

async function findProductsInGrouping(db, groupingId) {
  const { rows } = await db(
    `SELECT p.* FROM products p
     JOIN grouping_products gp ON gp.product_id = p.id
     WHERE gp.grouping_id = $1
     ORDER BY p.display_order, p.id`,
    [groupingId]
  );
  return rows;
}

async function findProductIdsInGrouping(db, groupingId) {
  const { rows } = await db(
    "SELECT product_id FROM grouping_products WHERE grouping_id = $1",
    [groupingId]
  );
  return rows.map((r) => r.product_id);
}

async function removeProductFromGrouping(db, productId, groupingId) {
  await db("DELETE FROM grouping_products WHERE product_id = $1 AND grouping_id = $2", [
    productId,
    groupingId,
  ]);
}

async function replaceProductsInGrouping(db, businessId, groupingId, productIds) {
  await db("DELETE FROM grouping_products WHERE grouping_id = $1", [groupingId]);
  if (productIds.length > 0) {
    await db(
      `INSERT INTO grouping_products (grouping_id, product_id)
       SELECT $1, p.id FROM products p
       WHERE p.business_id = $2 AND p.id = ANY($3::int[])
       ON CONFLICT DO NOTHING`,
      [groupingId, businessId, productIds]
    );
  }
}

export {
  findAllWithProductCount,
  findById,
  create,
  updateDetails,
  remove,
  findProductsInGrouping,
  findProductIdsInGrouping,
  removeProductFromGrouping,
  replaceProductsInGrouping,
};
export default {
  findAllWithProductCount,
  findById,
  create,
  updateDetails,
  remove,
  findProductsInGrouping,
  findProductIdsInGrouping,
  removeProductFromGrouping,
  replaceProductsInGrouping,
};
