async function findByUserId(db, uid) {
  const { rows } = await db("SELECT * FROM drivers WHERE user_id = $1", [uid]);
  return rows[0] || null;
}

async function upsert(db, uid, fields) {
  const { rows } = await db(
    `INSERT INTO drivers (user_id, active, is_available, base_latitude, base_longitude)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id) DO UPDATE SET
       active = EXCLUDED.active,
       is_available = EXCLUDED.is_available,
       base_latitude = COALESCE(EXCLUDED.base_latitude, drivers.base_latitude),
       base_longitude = COALESCE(EXCLUDED.base_longitude, drivers.base_longitude)
     RETURNING *`,
    [
      uid,
      fields.active !== false,
      fields.is_available === true,
      fields.base_latitude ?? null,
      fields.base_longitude ?? null,
    ]
  );
  return rows[0];
}

async function updateAvailability(db, uid, { is_available, base_latitude, base_longitude }) {
  const setClauses = [];
  const values = [];
  let i = 1;
  if (is_available !== undefined) {
    setClauses.push(`is_available = $${i++}`);
    values.push(is_available === true);
  }
  if (base_latitude !== undefined) {
    setClauses.push(`base_latitude = $${i++}`);
    values.push(base_latitude);
  }
  if (base_longitude !== undefined) {
    setClauses.push(`base_longitude = $${i++}`);
    values.push(base_longitude);
  }
  if (!setClauses.length) return findByUserId(db, uid);
  values.push(uid);
  const { rows } = await db(
    `UPDATE drivers SET ${setClauses.join(", ")} WHERE user_id = $${i} RETURNING *`,
    values
  );
  return rows[0] || null;
}

async function updateZone(db, uid, fields) {
  const columns = {
    base_latitude: "base_latitude",
    base_longitude: "base_longitude",
    service_radius_km: "service_radius_km",
    delivery_base_fee: "delivery_base_fee",
    delivery_price_per_km: "delivery_price_per_km",
    delivery_distance_factor: "delivery_distance_factor",
    delivery_min_fee: "delivery_min_fee",
    delivery_max_fee: "delivery_max_fee",
  };
  const setClauses = [];
  const values = [];
  let i = 1;
  for (const [key, column] of Object.entries(columns)) {
    if (fields[key] !== undefined) {
      setClauses.push(`${column} = $${i++}`);
      values.push(fields[key]);
    }
  }
  if (!setClauses.length) return findByUserId(db, uid);
  values.push(uid);
  const { rows } = await db(
    `UPDATE drivers SET ${setClauses.join(", ")} WHERE user_id = $${i} RETURNING *`,
    values
  );
  return rows[0] || null;
}

async function listNotifiable(db) {
  const { rows } = await db(
    `SELECT d.user_id, d.base_latitude, d.base_longitude,
            d.service_radius_km, d.delivery_base_fee, d.delivery_price_per_km,
            d.delivery_distance_factor, d.delivery_min_fee, d.delivery_max_fee,
            d.reputation_points, d.reputation_level, d.blocked_until,
            u.email, u.first_name, u.last_name
     FROM drivers d
     JOIN users u ON u.uid = d.user_id
     WHERE d.active = true AND d.is_available = true
       AND d.base_latitude IS NOT NULL AND d.base_longitude IS NOT NULL`
  );
  return rows;
}

async function setReputation(db, uid, points, level, blockedUntil = undefined) {
  const setClauses = ["reputation_points = $1", "reputation_level = $2"];
  const values = [points, level];
  if (blockedUntil !== undefined) {
    setClauses.push(`blocked_until = $${values.length + 1}`);
    values.push(blockedUntil);
  }
  values.push(uid);
  const { rows } = await db(
    `UPDATE drivers SET ${setClauses.join(", ")} WHERE user_id = $${values.length}
     RETURNING reputation_points, reputation_level, blocked_until`,
    values
  );
  return rows[0] || null;
}

async function setActive(db, uid, active) {
  const { rows } = await db(
    `INSERT INTO drivers (user_id, active, is_available)
     VALUES ($1, $2, false)
     ON CONFLICT (user_id) DO UPDATE SET active = EXCLUDED.active
     RETURNING *`,
    [uid, active === true]
  );
  return rows[0];
}

async function historyByDriver(db, uid) {
  const { rows } = await db(
    `SELECT order_number, delivered_at
     FROM orders
     WHERE driver_id = $1 AND status = 'delivered'
     ORDER BY delivered_at DESC`,
    [uid]
  );
  return rows;
}

export {
  findByUserId,
  upsert,
  updateAvailability,
  updateZone,
  listNotifiable,
  setReputation,
  setActive,
  historyByDriver,
};
export default {
  findByUserId,
  upsert,
  updateAvailability,
  updateZone,
  listNotifiable,
  setReputation,
  setActive,
  historyByDriver,
};
