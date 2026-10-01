export const ORDER_SERVICE_MODE = "order_service";

export const isOrderServiceMode = (mode) => mode === ORDER_SERVICE_MODE;

export const computeServiceCommission = (subtotal, rate) => {
  const base = Number(subtotal);
  const percent = Number(rate);
  if (!Number.isFinite(base) || base <= 0) return 0;
  if (!Number.isFinite(percent) || percent <= 0) return 0;
  return Math.ceil(Math.round(base * (percent / 100) * 1e6) / 1e6);
};
