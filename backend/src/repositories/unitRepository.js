const PRESETS = [
  { key: "pieces", name: "Pieza", short: "pz", step: 1, decimals: 0, sort: 1 },
  { key: "kg", name: "Kilo", short: "kg", step: 0.25, decimals: 2, sort: 2 },
  { key: "l", name: "Litro", short: "l", step: 0.25, decimals: 2, sort: 3 },
  { key: "ml", name: "Mililitro", short: "ml", step: 1, decimals: 0, sort: 4 },
  { key: "caja", name: "Caja", short: "cja", step: 1, decimals: 0, sort: 5 },
];

const nameToKey = (name) =>
  (name || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_]/g, "")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 20) || "custom";

async function findAll(db, { activeOnly = false } = {}) {
  const where = activeOnly ? "WHERE active = true" : "";
  const { rows } = await db(`SELECT * FROM unit_definitions ${where} ORDER BY sort_order, id`);
  return rows;
}

async function findById(db, id) {
  const { rows } = await db("SELECT * FROM unit_definitions WHERE id = $1", [id]);
  return rows[0] || null;
}

async function findByKey(db, key) {
  const { rows } = await db("SELECT * FROM unit_definitions WHERE key = $1", [key]);
  return rows[0] || null;
}

async function create(db, { key, name, short_label, step, decimals, active }) {
  const finalKey = key || nameToKey(name);
  const { rows } = await db(
    `INSERT INTO unit_definitions (key, name, short_label, step, decimals, is_preset, active, sort_order)
     VALUES ($1, $2, $3, $4, $5, false, $6, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM unit_definitions))
     RETURNING *`,
    [finalKey, name || finalKey, short_label || finalKey, step ?? 1, decimals ?? 0, active !== false]
  );
  return rows[0];
}

async function update(db, id, fields) {
  const allowed = ["name", "short_label", "step", "decimals", "active"];
  const setClauses = [];
  const values = [];
  let i = 1;
  for (const key of allowed) {
    if (fields[key] !== undefined) {
      setClauses.push(`${key} = $${i++}`);
      values.push(fields[key]);
    }
  }
  if (!setClauses.length) return findById(db, id);
  values.push(id);
  const { rows } = await db(
    `UPDATE unit_definitions SET ${setClauses.join(", ")} WHERE id = $${i} RETURNING *`,
    values
  );
  return rows[0] || null;
}

async function remove(db, id) {
  const unit = await findById(db, id);
  if (!unit) return null;
  if (unit.is_preset) return { error: "preset" };
  await db("UPDATE products SET unit_key = 'pieces' WHERE unit_key = $1", [unit.key]);
  await db("DELETE FROM unit_definitions WHERE id = $1", [id]);
  return { deleted: true };
}

async function resetPresets(db) {
  for (const p of PRESETS) {
    await db(
      `INSERT INTO unit_definitions (key, name, short_label, step, decimals, is_preset, active, sort_order)
       VALUES ($1, $2, $3, $4, $5, true, true, $6)
       ON CONFLICT (key) DO UPDATE SET
         name = EXCLUDED.name, short_label = EXCLUDED.short_label,
         step = EXCLUDED.step, decimals = EXCLUDED.decimals,
         is_preset = true, active = true`,
      [p.key, p.name, p.short, p.step, p.decimals, p.sort]
    );
  }
  return findAll(db);
}

export { findAll, findById, findByKey, create, update, remove, resetPresets, nameToKey, PRESETS };
export default { findAll, findById, findByKey, create, update, remove, resetPresets, nameToKey, PRESETS };