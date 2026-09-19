const DEFAULTS = {
  base_delivery_fee: 10,
  fee_items_step: 7,
  driver_notify_radius_km: 0.5,
  commission_rate: 5,
};

async function getAll(db) {
  const { rows } = await db("SELECT key, value FROM settings");
  return rows.reduce((acc, row) => ({ ...acc, [row.key]: row.value }), {});
}

async function getFeeConfig(db) {
  const settings = await getAll(db);
  const base = parseFloat(settings.base_delivery_fee);
  const step = parseFloat(settings.fee_items_step);
  return {
    baseFee: Number.isNaN(base) || base < 0 ? DEFAULTS.base_delivery_fee : base,
    itemsStep:
      Number.isNaN(step) || step < 1 ? DEFAULTS.fee_items_step : step,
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

export { getAll, getFeeConfig, getNumber, getCommissionRate, set, DEFAULTS };
export default { getAll, getFeeConfig, getNumber, getCommissionRate, set, DEFAULTS };
