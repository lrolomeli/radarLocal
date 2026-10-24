async function listByBusiness(db, businessId) {
  const { rows } = await db(
    `SELECT id, image, position, created_at
     FROM business_menu_images
     WHERE business_id = $1
     ORDER BY position, id`,
    [businessId]
  );
  return rows;
}

async function findById(db, id, businessId) {
  const { rows } = await db(
    "SELECT * FROM business_menu_images WHERE id = $1 AND business_id = $2",
    [id, businessId]
  );
  return rows[0] || null;
}

async function createMany(db, businessId, images) {
  if (!images.length) return [];
  const { rows: [{ next }] } = await db(
    `SELECT COALESCE(MAX(position), -1) + 1 AS next
     FROM business_menu_images
     WHERE business_id = $1`,
    [businessId]
  );
  const created = [];
  for (let index = 0; index < images.length; index += 1) {
    const { rows } = await db(
      `INSERT INTO business_menu_images (business_id, image, position)
       VALUES ($1, $2, $3)
       RETURNING id, image, position, created_at`,
      [businessId, images[index], next + index]
    );
    created.push(rows[0]);
  }
  return created;
}

async function remove(db, id, businessId) {
  const { rows } = await db(
    "DELETE FROM business_menu_images WHERE id = $1 AND business_id = $2 RETURNING *",
    [id, businessId]
  );
  return rows[0] || null;
}

async function reorder(db, businessId, imageIds) {
  for (let index = 0; index < imageIds.length; index += 1) {
    await db(
      "UPDATE business_menu_images SET position = $1 WHERE id = $2 AND business_id = $3",
      [index, imageIds[index], businessId]
    );
  }
}

export {
  listByBusiness,
  findById,
  createMany,
  remove,
  reorder,
};
export default {
  listByBusiness,
  findById,
  createMany,
  remove,
  reorder,
};
