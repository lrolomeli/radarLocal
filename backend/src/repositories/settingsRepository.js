import { DEFAULT_COMMISSION_RATE } from "../../helpers/pricing.js";

const DEFAULTS = {
  driver_notify_radius_km: 0.5,
  commission_rate: DEFAULT_COMMISSION_RATE,
  store_commission_rate: 5,
  delivery_block_meters: 100,
  delivery_block_price: 4,
  order_max_items: 10,
  reputation_base_points: 25,
  reputation_points_growth: 2,
  reputation_base_limit: 125,
  reputation_limit_step: 25,
  reputation_max_order: 1000,
  driver_commission_share: 50,
  driver_block_days: 2,
  driver_max_level: 11,
  driver_return_timeout_days: 3,
  driver_max_active_orders: 3,
  driver_stall_timeout_minutes: 30,
  loyalty_coupon_orders: 5,
};

async function getAll(db) {
  const { rows } = await db("SELECT key, value FROM settings");
  return rows.reduce((acc, row) => ({ ...acc, [row.key]: row.value }), {});
}

async function getNumber(db, key, fallback) {
  const { rows } = await db("SELECT value FROM settings WHERE key = $1", [key]);
  const parsed = parseFloat(rows[0]?.value);
  return Number.isNaN(parsed) ? fallback : parsed;
}

async function getOrderMaxItems(db) {
  const value = await getNumber(db, "order_max_items", DEFAULTS.order_max_items);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : DEFAULTS.order_max_items;
}

async function getDeliveryBlockMeters(db) {
  const value = await getNumber(db, "delivery_block_meters", DEFAULTS.delivery_block_meters);
  return Number.isFinite(value) && value >= 1 ? Math.floor(value) : DEFAULTS.delivery_block_meters;
}

async function getDeliveryBlockPrice(db) {
  const value = await getNumber(db, "delivery_block_price", DEFAULTS.delivery_block_price);
  return Number.isFinite(value) && value >= 1 ? Math.floor(value) : DEFAULTS.delivery_block_price;
}

async function getCommissionRate(db) {
  const rate = await getNumber(db, "commission_rate", DEFAULTS.commission_rate);
  return Number.isNaN(rate) || rate < 0 ? DEFAULTS.commission_rate : rate;
}

async function getStoreCommissionRate(db) {
  const rate = await getNumber(db, "store_commission_rate", DEFAULTS.store_commission_rate);
  return Number.isNaN(rate) || rate < 0 ? DEFAULTS.store_commission_rate : rate;
}

async function getLoyaltyCouponOrders(db) {
  const value = await getNumber(db, "loyalty_coupon_orders", DEFAULTS.loyalty_coupon_orders);
  return Number.isFinite(value) && value >= 1 ? Math.floor(value) : DEFAULTS.loyalty_coupon_orders;
}

async function getDriverConfig(db) {
  const [share, blockDays, maxLevel, maxActiveOrders] = await Promise.all([
    getNumber(db, "driver_commission_share", DEFAULTS.driver_commission_share),
    getNumber(db, "driver_block_days", DEFAULTS.driver_block_days),
    getNumber(db, "driver_max_level", DEFAULTS.driver_max_level),
    getNumber(db, "driver_max_active_orders", DEFAULTS.driver_max_active_orders),
  ]);
  return {
    commissionShare: share >= 0 ? share : DEFAULTS.driver_commission_share,
    blockDays: blockDays >= 0 ? blockDays : DEFAULTS.driver_block_days,
    maxLevel: maxLevel > 0 ? maxLevel : DEFAULTS.driver_max_level,
    maxActiveOrders:
      Number.isFinite(maxActiveOrders) && maxActiveOrders > 0
        ? Math.floor(maxActiveOrders)
        : DEFAULTS.driver_max_active_orders,
  };
}

async function getStallTimeoutMinutes(db) {
  const value = await getNumber(
    db,
    "driver_stall_timeout_minutes",
    DEFAULTS.driver_stall_timeout_minutes
  );
  return Number.isFinite(value) && value > 0 ? value : DEFAULTS.driver_stall_timeout_minutes;
}

async function getOfficeConfig(db) {
  const { rows } = await db(
    "SELECT key, value FROM settings WHERE key = ANY($1::text[])",
    [["office_address", "office_latitude", "office_longitude"]]
  );
  const values = rows.reduce((acc, row) => ({ ...acc, [row.key]: row.value }), {});
  const lat = parseFloat(values.office_latitude);
  const lng = parseFloat(values.office_longitude);
  return {
    address: values.office_address || "",
    latitude: Number.isFinite(lat) ? lat : null,
    longitude: Number.isFinite(lng) ? lng : null,
  };
}

async function getReputationConfig(db) {
  const basePoints = await getNumber(db, "reputation_base_points", DEFAULTS.reputation_base_points);
  const growthFactor = await getNumber(db, "reputation_points_growth", DEFAULTS.reputation_points_growth);
  const baseLimit = await getNumber(db, "reputation_base_limit", DEFAULTS.reputation_base_limit);
  const limitStep = await getNumber(db, "reputation_limit_step", DEFAULTS.reputation_limit_step);
  const maxOrder = await getNumber(db, "reputation_max_order", DEFAULTS.reputation_max_order);
  return {
    basePoints: basePoints > 0 ? basePoints : DEFAULTS.reputation_base_points,
    growthFactor: growthFactor > 1 ? growthFactor : DEFAULTS.reputation_points_growth,
    baseLimit: baseLimit >= 0 ? baseLimit : DEFAULTS.reputation_base_limit,
    limitStep: limitStep >= 0 ? limitStep : DEFAULTS.reputation_limit_step,
    maxOrder: maxOrder > 0 ? maxOrder : DEFAULTS.reputation_max_order,
  };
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

export {
  getAll,
  getNumber,
  getOrderMaxItems,
  getDeliveryBlockMeters,
  getDeliveryBlockPrice,
  getCommissionRate,
  getStoreCommissionRate,
  getLoyaltyCouponOrders,
  getReputationConfig,
  getDriverConfig,
  getStallTimeoutMinutes,
  getOfficeConfig,
  set,
  DEFAULTS,
};
export default {
  getAll,
  getNumber,
  getOrderMaxItems,
  getDeliveryBlockMeters,
  getDeliveryBlockPrice,
  getCommissionRate,
  getStoreCommissionRate,
  getLoyaltyCouponOrders,
  getReputationConfig,
  getDriverConfig,
  getStallTimeoutMinutes,
  getOfficeConfig,
  set,
  DEFAULTS,
};
