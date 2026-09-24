export const REPUTATION_DEFAULTS = {
  basePoints: 25,
  growthFactor: 2,
  baseLimit: 125,
  limitStep: 25,
  maxOrder: 1000,
};

const toPositive = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

const round2 = (value) => Math.round(value * 100) / 100;

const readConfig = (config = {}) => {
  const base = toPositive(config.basePoints, REPUTATION_DEFAULTS.basePoints) || REPUTATION_DEFAULTS.basePoints;
  const growth = toPositive(config.growthFactor, REPUTATION_DEFAULTS.growthFactor);
  return { base, growth: growth > 1 ? growth : REPUTATION_DEFAULTS.growthFactor };
};

export const levelThreshold = (level, config = {}) => {
  const { base, growth } = readConfig(config);
  const lvl = toPositive(level, 0);
  if (lvl <= 0) return 0;
  const threshold = base * Math.pow(growth, lvl - 1);
  return Number.isFinite(threshold) ? threshold : Infinity;
};

export const reputationLevel = (points, config = {}) => {
  const { base, growth } = readConfig(config);
  const safePoints = Math.max(0, Number(points) || 0);
  let level = 0;
  let threshold = base;
  while (safePoints >= threshold) {
    level += 1;
    threshold *= growth;
  }
  return level;
};

export const reputationLimit = (level, config = {}) => {
  const base = toPositive(config.baseLimit, REPUTATION_DEFAULTS.baseLimit);
  const step = toPositive(config.limitStep, REPUTATION_DEFAULTS.limitStep);
  const max = toPositive(config.maxOrder, REPUTATION_DEFAULTS.maxOrder);
  const lvl = Math.max(0, Math.floor(toPositive(level, 0)));
  const growth = (lvl * (lvl + 1)) / 2;
  return Math.min(max, base + step * growth);
};

export const reputationProgress = (points, config = {}) => {
  const safePoints = Math.max(0, Number(points) || 0);
  const level = reputationLevel(safePoints, config);
  const levelFloor = levelThreshold(level, config);
  const nextLevelPoints = levelThreshold(level + 1, config);
  const pointsToNextLevel = round2(Math.max(0, nextLevelPoints - safePoints));
  return { level, levelFloor, nextLevelPoints, pointsToNextLevel };
};

export default {
  reputationLevel,
  reputationLimit,
  reputationProgress,
  levelThreshold,
  REPUTATION_DEFAULTS,
};
