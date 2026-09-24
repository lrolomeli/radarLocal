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

export const computePublicPrice = (basePrice, rate = DEFAULT_COMMISSION_RATE) => {
  if (basePrice === null || basePrice === undefined || basePrice === "") return null;
  const base = Number(basePrice);
  if (!Number.isFinite(base) || base < 0) return null;
  const percent = normalizeRate(rate);
  return Math.ceil(round(base * (1 + percent / 100)));
};

export default { computePublicPrice, DEFAULT_COMMISSION_RATE };
