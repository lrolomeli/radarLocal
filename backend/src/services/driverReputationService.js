import { haversine } from "../../helpers/distance.js";
import { levelFromPoints } from "../../helpers/driverReputation.js";
import driverRepo from "../repositories/driverRepository.js";
import settingsRepo from "../repositories/settingsRepository.js";

const toNum = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
};

const isBlockedRow = (driver) =>
  Boolean(driver.blocked_until && new Date(driver.blocked_until) > new Date());

async function higherLevelDrivers(db, uid, level, driverConfig) {
  const drivers = await driverRepo.listNotifiable(db);
  return drivers
    .filter((driver) => driver.user_id !== uid)
    .filter((driver) => !isBlockedRow(driver))
    .map((driver) => ({
      ...driver,
      level: levelFromPoints(driver.reputation_points, driverConfig),
    }))
    .filter((driver) => driver.level > level);
}

const hasHigherInZone = (higherDrivers, order, radiusKm) => {
  const orderLat = toNum(order.latitude);
  const orderLng = toNum(order.longitude);
  if (orderLat === null || orderLng === null) return false;
  return higherDrivers.some((driver) => {
    const lat = toNum(driver.base_latitude);
    const lng = toNum(driver.base_longitude);
    if (lat === null || lng === null) return false;
    return haversine(orderLat, orderLng, lat, lng) <= radiusKm;
  });
};

async function awardDriverPoint(db, uid) {
  const driverConfig = await settingsRepo.getDriverConfig(db);
  const driver = await driverRepo.findByUserId(db, uid);
  const points = (Number(driver?.reputation_points) || 0) + 1;
  const level = levelFromPoints(points, driverConfig);
  await driverRepo.setReputation(db, uid, points, level, null);
}

async function penalizeDriver(db, uid) {
  const driverConfig = await settingsRepo.getDriverConfig(db);
  const driver = await driverRepo.findByUserId(db, uid);
  const points = Math.max(0, (Number(driver?.reputation_points) || 0) - 1);
  const level = levelFromPoints(points, driverConfig);
  let blockedUntil = null;
  if (level <= 0) {
    blockedUntil = new Date(Date.now() + driverConfig.blockDays * 24 * 60 * 60 * 1000);
  }
  await driverRepo.setReputation(db, uid, points, level, blockedUntil);
  return { points, level, blockedUntil };
}

export { higherLevelDrivers, hasHigherInZone, awardDriverPoint, penalizeDriver };
export default { higherLevelDrivers, hasHigherInZone, awardDriverPoint, penalizeDriver };
