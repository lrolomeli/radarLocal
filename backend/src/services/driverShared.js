import driverRepo from "../repositories/driverRepository.js";

const ACTIVE_ORDER_STATUSES = ["accepted", "at_store", "on_the_way", "arrived"];
const STALLABLE_ORDER_STATUSES = ["accepted", "at_store", "on_the_way"];

const toNum = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
};

const safeNotify = async (promise) => {
  try {
    await promise;
  } catch (err) {
    console.error(`[notify] ${err.message}`);
  }
};

async function isBlocked(db, uid) {
  const driver = await driverRepo.findByUserId(db, uid);
  if (!driver?.blocked_until) return false;
  return new Date(driver.blocked_until) > new Date();
}

async function countActiveOrders(db, uid) {
  const { rows } = await db(
    `SELECT COUNT(*)::int AS count FROM orders
     WHERE driver_id = $1 AND status = ANY($2::text[])`,
    [uid, ACTIVE_ORDER_STATUSES]
  );
  return rows[0]?.count || 0;
}

async function activeBusinessIds(db, uid) {
  const { rows } = await db(
    `SELECT DISTINCT business_id FROM orders
     WHERE driver_id = $1 AND status = ANY($2::text[])`,
    [uid, ACTIVE_ORDER_STATUSES]
  );
  return new Set(rows.map((row) => row.business_id));
}

export {
  ACTIVE_ORDER_STATUSES,
  STALLABLE_ORDER_STATUSES,
  toNum,
  safeNotify,
  isBlocked,
  countActiveOrders,
  activeBusinessIds,
};
export default {
  ACTIVE_ORDER_STATUSES,
  STALLABLE_ORDER_STATUSES,
  toNum,
  safeNotify,
  isBlocked,
  countActiveOrders,
  activeBusinessIds,
};
