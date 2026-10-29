export const DRIVER_MAX_LEVEL = 150;
export const WAIT_BONUS_MINUTES = 5;

export const DRIVER_POINT_PENALTIES = {
  rejection: 20,
  stalled: 20,
  failedReturn: 40,
  completedReturn: 20,
};

export const clampDriverLevel = (value) => {
  const n = Number(value);
  const safe = Number.isFinite(n) ? Math.floor(n) : 0;
  return Math.min(Math.max(0, safe), DRIVER_MAX_LEVEL);
};

export const pointsForLevel = (level) => {
  const n = clampDriverLevel(level);
  return 20 * n + 2 * n * n;
};

export const levelFromPoints = (points) => {
  const value = Number(points);
  if (!Number.isFinite(value) || value <= 0) return 0;
  let level = 0;
  for (let n = 1; n <= DRIVER_MAX_LEVEL; n += 1) {
    if (pointsForLevel(n) <= value) level = n;
    else break;
  }
  return level;
};

export const nextLevelPoints = (level) => {
  const current = clampDriverLevel(level);
  if (current >= DRIVER_MAX_LEVEL) return null;
  return pointsForLevel(current + 1);
};

export const levelProgress = (points) => {
  const value = Math.max(0, Number(points) || 0);
  const level = levelFromPoints(value);
  const floorPoints = pointsForLevel(level);
  const nextPoints = nextLevelPoints(level);
  return {
    level,
    levelPoints: value,
    levelFloorPoints: floorPoints,
    nextLevelPoints: nextPoints,
    pointsToNextLevel:
      nextPoints === null ? null : Math.max(0, Math.ceil(nextPoints - value)),
  };
};

export const waitBonusPoints = (createdAt, now = Date.now()) => {
  const start = new Date(createdAt).getTime();
  if (!Number.isFinite(start) || start >= now) return 0;
  const minutes = (now - start) / 60000;
  return Math.max(0, Math.floor(minutes / WAIT_BONUS_MINUTES));
};

export const deliverySpeedFactor = (minutes) => {
  const value = Number(minutes);
  if (!Number.isFinite(value) || value <= 20) return 1.5;
  if (value <= 35) return 1.25;
  if (value <= 50) return 1;
  if (value <= 70) return 0.75;
  return 0.5;
};

export const deliveryMinutes = (order) => {
  const start = new Date(order?.accepted_at || order?.created_at);
  const end = new Date(order?.delivered_at || Date.now());
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  return Math.max(0, (end.getTime() - start.getTime()) / 60000);
};

export const deliveryPoints = ({ stars = 5, minutes = 0 } = {}) => {
  const rating = Number(stars);
  const safeRating = Number.isFinite(rating) ? Math.min(5, Math.max(1, rating)) : 5;
  const raw = safeRating * 4 * deliverySpeedFactor(minutes);
  return Math.max(2, Math.round(raw * 100) / 100);
};

export const commissionShare = (commissionAmount, sharePct = 50) => {
  const amount = Number(commissionAmount);
  const pct = Number(sharePct);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const safePct = Number.isFinite(pct) && pct >= 0 ? pct : 50;
  return Math.round(amount * (safePct / 100) * 100) / 100;
};

export default {
  DRIVER_MAX_LEVEL,
  DRIVER_POINT_PENALTIES,
  WAIT_BONUS_MINUTES,
  waitBonusPoints,
  clampDriverLevel,
  pointsForLevel,
  levelFromPoints,
  nextLevelPoints,
  levelProgress,
  deliverySpeedFactor,
  deliveryMinutes,
  deliveryPoints,
  commissionShare,
};
