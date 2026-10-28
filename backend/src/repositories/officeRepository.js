const FIELDS = ["name", "address", "latitude", "longitude", "phone", "hours", "active"];

async function findAll(db) {
  const { rows } = await db(
    "SELECT * FROM offices ORDER BY active DESC, name ASC, id ASC"
  );
  return rows;
}

async function findActive(db) {
  const { rows } = await db(
    "SELECT * FROM offices WHERE active = true ORDER BY name ASC, id ASC"
  );
  return rows;
}

async function findById(db, id) {
  const { rows } = await db("SELECT * FROM offices WHERE id = $1", [id]);
  return rows[0] || null;
}

async function create(db, data) {
  const fields = [];
  const values = [];
  for (const key of FIELDS) {
    if (data[key] !== undefined) {
      fields.push(key);
      values.push(data[key]);
    }
  }
  const placeholders = fields.map((_, index) => `$${index + 1}`).join(", ");
  const { rows } = await db(
    `INSERT INTO offices (${fields.join(", ")}) VALUES (${placeholders}) RETURNING *`,
    values
  );
  return rows[0] || null;
}

async function update(db, id, data) {
  const setClauses = [];
  const values = [];
  let index = 1;
  for (const key of FIELDS) {
    if (data[key] !== undefined) {
      setClauses.push(`${key} = $${index++}`);
      values.push(data[key]);
    }
  }
  if (!setClauses.length) return findById(db, id);
  setClauses.push("updated_at = now()");
  values.push(id);
  const { rows } = await db(
    `UPDATE offices SET ${setClauses.join(", ")} WHERE id = $${index} RETURNING *`,
    values
  );
  return rows[0] || null;
}

async function remove(db, id) {
  const { rows } = await db("DELETE FROM offices WHERE id = $1 RETURNING id", [id]);
  return rows[0] || null;
}

export { findAll, findActive, findById, create, update, remove };
export default { findAll, findActive, findById, create, update, remove };
