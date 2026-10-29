export const ORDER_SERVICE_MODE = "order_service";
export const DRIVER_RISK_MODE = "driver_risk";

export const isOrderServiceMode = (mode) => mode === ORDER_SERVICE_MODE;
export const isDriverRiskMode = (mode) => mode === DRIVER_RISK_MODE;

export const showsServiceLine = (order) =>
  isOrderServiceMode(order?.pricing_mode) &&
  !isDriverRiskMode(order?.commission_mode) &&
  Number(order?.commission_amount) > 0;

export const getDeliveryBreakdown = ({ delivery_fee, discount_amount, discount_kind } = {}) => {
  const fee = Number(delivery_fee) || 0;
  const discount = discount_kind === "coupon" ? Number(discount_amount) || 0 : 0;
  const shippingDiscount = Math.min(Math.max(fee, 0), discount);
  const effectiveFee = Math.max(0, Math.round((fee - shippingDiscount) * 100) / 100);
  const remainingDiscount = Math.max(0, Math.round((discount - shippingDiscount) * 100) / 100);
  return { isFree: effectiveFee === 0, effectiveFee, remainingDiscount };
};
