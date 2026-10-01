const FALLBACK_COMMISSION_RATE = 10;

const parseRate = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};

export const DEFAULT_COMMISSION_RATE = parseRate(
  process.env.DEFAULT_COMMISSION_RATE,
  FALLBACK_COMMISSION_RATE
);

export const PRICING_MODES = ["per_product", "order_service"];
export const DEFAULT_PRICING_MODE = "order_service";

const round = (value, digits = 6) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

const normalizeRate = (rate) => parseRate(rate, DEFAULT_COMMISSION_RATE);

export const normalizePricingMode = (mode) =>
  PRICING_MODES.includes(mode) ? mode : DEFAULT_PRICING_MODE;

export const computePublicPrice = (basePrice, rate = DEFAULT_COMMISSION_RATE) => {
  if (basePrice === null || basePrice === undefined || basePrice === "") return null;
  const base = Number(basePrice);
  if (!Number.isFinite(base) || base < 0) return null;
  const percent = normalizeRate(rate);
  return Math.ceil(round(base * (1 + percent / 100)));
};

export const computeServiceCommission = (subtotal, rate = DEFAULT_COMMISSION_RATE) => {
  const base = Number(subtotal);
  if (!Number.isFinite(base) || base <= 0) return 0;
  const percent = normalizeRate(rate);
  return Math.ceil(round(base * (percent / 100)));
};

export const computeUnitPrice = (basePrice, rate = DEFAULT_COMMISSION_RATE, mode = DEFAULT_PRICING_MODE) => {
  if (basePrice === null || basePrice === undefined || basePrice === "") return null;
  if (normalizePricingMode(mode) === "order_service") {
    const base = Number(basePrice);
    if (!Number.isFinite(base) || base < 0) return null;
    return base;
  }
  return computePublicPrice(basePrice, rate);
};

export default {
  computePublicPrice,
  computeServiceCommission,
  computeUnitPrice,
  normalizePricingMode,
  DEFAULT_COMMISSION_RATE,
  DEFAULT_PRICING_MODE,
  PRICING_MODES,
};
