const DEFAULTS = {
  driver_notify_radius_km: 0.5,
  commission_rate: 5,
  delivery_meters_per_peso: 25,
  delivery_peso_per_product: 1,
  delivery_peso_per_kg: 2,
};

async function getAll(db) {
  const { rows } = await db("SELECT key, value FROM settings");
  return rows.reduce((acc, row) => ({ ...acc, [row.key]: row.value }), {});
}

async function getDeliveryConfig(db) {
  const [metersPerPeso, pesoPerProduct, pesoPerKg] = await Promise.all([
    getNumber(db, "delivery_meters_per_peso", DEFAULTS.delivery_meters_per_peso),
    getNumber(db, "delivery_peso_per_product", DEFAULTS.delivery_peso_per_product),
    getNumber(db, "delivery_peso_per_kg", DEFAULTS.delivery_peso_per_kg),
  ]);
  return {
    metersPerPeso: metersPerPeso > 0 ? metersPerPeso : DEFAULTS.delivery_meters_per_peso,
    pesoPerProduct: pesoPerProduct >= 0 ? pesoPerProduct : DEFAULTS.delivery_peso_per_product,
    pesoPerKg: pesoPerKg >= 0 ? pesoPerKg : DEFAULTS.delivery_peso_per_kg,
  };
}

async function getNumber(db, key, fallback) {
  const { rows } = await db("SELECT value FROM settings WHERE key = $1", [key]);
  const parsed = parseFloat(rows[0]?.value);
  return Number.isNaN(parsed) ? fallback : parsed;
}

async function getCommissionRate(db) {
  const rate = await getNumber(db, "commission_rate", DEFAULTS.commission_rate);
  return Number.isNaN(rate) || rate < 0 ? DEFAULTS.commission_rate : rate;
}

async function set(db, key, value) {
  const { rows } = await db(
    `INSERT INTO settings (key, value) VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
     RETURNING *`,
    [key, String(value)]
  );
  return rows[0];
}

export { getAll, getDeliveryConfig, getNumber, getCommissionRate, set, DEFAULTS };
export default { getAll, getDeliveryConfig, getNumber, getCommissionRate, set, DEFAULTS };
