const FALLBACK_COMMISSION_RATE = 10;

const parseRate = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};

export const DEFAULT_COMMISSION_RATE = parseRate(
  process.env.DEFAULT_COMMISSION_RATE,
  FALLBACK_COMMISSION_RATE
);

const round = (value, digits = 6) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

const normalizeRate = (rate) => parseRate(rate, DEFAULT_COMMISSION_RATE);

export const computeServiceCommission = (subtotal, rate = DEFAULT_COMMISSION_RATE) => {
  const base = Number(subtotal);
  if (!Number.isFinite(base) || base <= 0) return 0;
  const percent = normalizeRate(rate);
  return Math.ceil(round(base * (percent / 100)));
};

export default {
  computeServiceCommission,
  DEFAULT_COMMISSION_RATE,
};
