const FALLBACK_COMMISSION_RATE = 15;

export const COMMISSION_MODES = {
  PLATFORM: "platform",
  DRIVER_RISK: "driver_risk",
};

export const DEFAULT_COMMISSION_MODE = COMMISSION_MODES.DRIVER_RISK;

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

export const normalizeCommissionMode = (mode) =>
  mode === COMMISSION_MODES.DRIVER_RISK
    ? COMMISSION_MODES.DRIVER_RISK
    : COMMISSION_MODES.PLATFORM;

export const computeServiceCommission = (subtotal, rate = DEFAULT_COMMISSION_RATE) => {
  const base = Number(subtotal);
  if (!Number.isFinite(base) || base <= 0) return 0;
  const percent = normalizeRate(rate);
  return Math.ceil(round(base * (percent / 100)));
};

export const computePlatformFee = (subtotal, rate = 0) => {
  const base = Number(subtotal);
  const percent = Number(rate);
  if (!Number.isFinite(base) || base <= 0) return 0;
  if (!Number.isFinite(percent) || percent <= 0) return 0;
  return Math.ceil(round(base * (Math.min(percent, 100) / 100)));
};

// Alias histórico: la comisión de negocio y la comisión de plataforma usan la misma base.
export const computeBusinessCommission = (subtotal, rate = 0) =>
  computePlatformFee(subtotal, rate);

export const computeRiskFee = (subtotal, rate = 0) => {
  const base = Number(subtotal);
  const percent = Number(rate);
  if (!Number.isFinite(base) || base <= 0) return 0;
  if (!Number.isFinite(percent) || percent <= 0) return 0;
  return Math.ceil(round(base * (Math.min(percent, 100) / 100)));
};

// La comisión del repartidor reemplaza al antiguo "riesgo".
export const computeDriverCommission = (subtotal, rate = 0) => computeRiskFee(subtotal, rate);

export default {
  COMMISSION_MODES,
  DEFAULT_COMMISSION_MODE,
  DEFAULT_COMMISSION_RATE,
  normalizeCommissionMode,
  computeServiceCommission,
  computePlatformFee,
  computeRiskFee,
  computeDriverCommission,
  computeBusinessCommission,
};
