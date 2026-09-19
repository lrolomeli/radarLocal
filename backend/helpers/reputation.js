export const REPUTATION_DEFAULTS = {
  pointsPerLevel: 100,
  baseLimit: 125,
  limitStep: 25,
  maxOrder: 1000,
};

const toPositive = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

export const reputationLevel = (points, config = {}) => {
  const perLevel = toPositive(config.pointsPerLevel, REPUTATION_DEFAULTS.pointsPerLevel) || 100;
  return Math.floor(toPositive(points, 0) / perLevel);
};

export const reputationLimit = (level, config = {}) => {
  const base = toPositive(config.baseLimit, REPUTATION_DEFAULTS.baseLimit);
  const step = toPositive(config.limitStep, REPUTATION_DEFAULTS.limitStep);
  const max = toPositive(config.maxOrder, REPUTATION_DEFAULTS.maxOrder);
  const lvl = Math.max(0, Math.floor(toPositive(level, 0)));
  const growth = (lvl * (lvl + 1)) / 2;
  return Math.min(max, base + step * growth);
};

export default { reputationLevel, reputationLimit, REPUTATION_DEFAULTS };
