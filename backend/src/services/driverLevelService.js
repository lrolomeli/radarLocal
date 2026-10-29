import {
  clampDriverLevel,
  deliveryMinutes,
  deliveryPoints,
  levelFromPoints,
  levelProgress,
  pointsForLevel,
} from "../../helpers/driverReputation.js";
import driverRepo from "../repositories/driverRepository.js";
import orderRepo from "../repositories/orderRepository.js";

async function awardLevelPoints(db, uid, points) {
  const driver = await driverRepo.findByUserId(db, uid);
  const nextPoints = Math.max(0, (Number(driver?.level_points) || 0) + Number(points || 0));
  const level = levelFromPoints(nextPoints);
  await driverRepo.setLevelProgress(db, uid, nextPoints, level);
  return levelProgress(nextPoints);
}

async function penalizeLevelPoints(db, uid, points) {
  return awardLevelPoints(db, uid, -Math.abs(Number(points) || 0));
}

async function awardDeliveryPoints(db, order, { stars = 5 } = {}) {
  if (!order?.driver_id) return null;
  const minutes = deliveryMinutes(order);
  const waitBonus = Number(order.driver_wait_bonus_points) || 0;
  const points = deliveryPoints({ stars, minutes }) + waitBonus;
  const progress = await awardLevelPoints(db, order.driver_id, points);
  await orderRepo.setDriverPoints(db, order.id, { points, finalized: false });
  return { points, minutes, ...progress };
}

async function setDriverLevel(db, uid, level) {
  const safe = clampDriverLevel(level);
  const points = pointsForLevel(safe);
  await driverRepo.setLevelProgress(db, uid, points, safe);
  return { level: safe, levelPoints: points };
}

export { awardLevelPoints, penalizeLevelPoints, awardDeliveryPoints, setDriverLevel };
export default {
  awardLevelPoints,
  penalizeLevelPoints,
  awardDeliveryPoints,
  setDriverLevel,
};
