async function create(db, userId, address) {
  const fields = [];
  const values = [];
  let i = 1;
  for (const key of ["label", "street", "ext_num", "int_num", "colonia", "city", "zip", "notes", "latitude", "longitude"]) {
    if (address[key] !== undefined && address[key] !== null && address[key] !== "") {
      fields.push(`${key} = $${i++}`);
      values.push(address[key]);
    }
  }
  fields.push(`user_id = $${i++}`, `is_active = $${i++}`);
  values.push(userId, Boolean(address.is_active));
  const columns = fields.map((f) => f.split(" = ")[0]).join(", ");
  const placeholders = fields.map((_, idx) => `$${idx + 1}`).join(", ");
  const { rows } = await db(
    `INSERT INTO addresses (${columns}) VALUES (${placeholders}) RETURNING *`,
    values
  );
  return rows[0];
}

async function findAllByUserId(db, userId) {
  const { rows } = await db(
    "SELECT * FROM addresses WHERE user_id = $1 ORDER BY is_active DESC, created_at DESC",
    [userId]
  );
  return rows;
}

async function findByIdAndUserId(db, id, userId) {
  const { rows } = await db("SELECT * FROM addresses WHERE id = $1 AND user_id = $2", [id, userId]);
  return rows[0] || null;
}

async function findActiveByUserId(db, userId) {
  const { rows } = await db(
    "SELECT * FROM addresses WHERE user_id = $1 AND is_active = true LIMIT 1",
    [userId]
  );
  return rows[0] || null;
}

async function countByUserId(db, userId) {
  const { rows } = await db("SELECT id FROM addresses WHERE user_id = $1", [userId]);
  return rows.length;
}

async function update(db, id, userId, fields) {
  const setClauses = [];
  const values = [];
  let i = 1;
  for (const key of ["label", "street", "ext_num", "int_num", "colonia", "city", "zip", "notes", "latitude", "longitude"]) {
    if (fields[key] !== undefined) {
      setClauses.push(`${key} = $${i++}`);
      values.push(fields[key]);
    }
  }
  if (!setClauses.length) return findByIdAndUserId(db, id, userId);
  values.push(id, userId);
  const { rows } = await db(
    `UPDATE addresses SET ${setClauses.join(", ")} WHERE id = $${i} AND user_id = $${i + 1} RETURNING *`,
    values
  );
  return rows[0] || null;
}

async function setActive(db, userId, id) {
  await db("UPDATE addresses SET is_active = false WHERE user_id = $1", [userId]);
  const { rows } = await db(
    "UPDATE addresses SET is_active = true WHERE id = $1 AND user_id = $2 RETURNING *",
    [id, userId]
  );
  return rows[0] || null;
}

async function remove(db, id, userId) {
  const { rows } = await db(
    "DELETE FROM addresses WHERE id = $1 AND user_id = $2 RETURNING *",
    [id, userId]
  );
  return rows[0] || null;
}

async function setLatestAsActive(db, userId) {
  await db(
    `UPDATE addresses SET is_active = true
     WHERE user_id = $1 AND id = (
       SELECT id FROM addresses WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1
     )`,
    [userId]
  );
}

export {
  create,
  findAllByUserId,
  findByIdAndUserId,
  findActiveByUserId,
  countByUserId,
  update,
  setActive,
  remove,
  setLatestAsActive,
};
export default {
  create,
  findAllByUserId,
  findByIdAndUserId,
  findActiveByUserId,
  countByUserId,
  update,
  setActive,
  remove,
  setLatestAsActive,
};