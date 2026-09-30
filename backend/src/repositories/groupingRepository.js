async function findAllWithProductCount(db, businessId) {
  const { rows } = await db(
    `SELECT g.*, COUNT(p.id)::int AS product_count
     FROM groupings g
     LEFT JOIN products p ON p.grouping_id = g.id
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
    "SELECT * FROM products WHERE grouping_id = $1 ORDER BY name",
    [groupingId]
  );
  return rows;
}

async function findProductIdsInGrouping(db, groupingId) {
  const { rows } = await db(
    "SELECT id FROM products WHERE grouping_id = $1",
    [groupingId]
  );
  return rows.map((r) => r.id);
}

async function removeProductFromGrouping(db, productId, businessId) {
  await db(
    "UPDATE products SET grouping_id = NULL WHERE id = $1 AND business_id = $2",
    [productId, businessId]
  );
}

async function replaceProductsInGrouping(db, businessId, groupingId, productIds) {
  await db("UPDATE products SET grouping_id = NULL WHERE grouping_id = $1", [groupingId]);
  if (productIds.length > 0) {
    await db(
      "UPDATE products SET grouping_id = $1 WHERE business_id = $2 AND id = ANY($3::int[])",
      [groupingId, businessId, productIds]
    );
  }
}

async function deleteProducts(db, groupingId) {
  await db("DELETE FROM products WHERE grouping_id = $1", [groupingId]);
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
  deleteProducts,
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
  deleteProducts,
};
