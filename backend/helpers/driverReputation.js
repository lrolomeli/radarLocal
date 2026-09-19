export const DRIVER_MAX_LEVEL = 11;

export const MAX_EARNINGS_BY_LEVEL = {
  0: 20,
  1: 30,
  2: 40,
  3: 50,
  4: 60,
  5: 70,
  6: 80,
  7: 90,
  8: 100,
  9: 120,
  10: 150,
  11: Infinity,
};

export const levelFromPoints = (points, { maxLevel = DRIVER_MAX_LEVEL } = {}) => {
  const n = Number(points);
  const safe = Number.isFinite(n) ? Math.floor(n) : 0;
  return Math.min(Math.max(0, safe), Math.min(maxLevel, DRIVER_MAX_LEVEL));
};

export const maxEarningsForLevel = (level) => {
  const lvl = levelFromPoints(level);
  return MAX_EARNINGS_BY_LEVEL[lvl] ?? Infinity;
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
  MAX_EARNINGS_BY_LEVEL,
  levelFromPoints,
  maxEarningsForLevel,
  commissionShare,
};
