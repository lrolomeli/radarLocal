import { COMMISSION_MODES, normalizeCommissionMode } from "../../helpers/pricing.js";
import { haversine } from "../../helpers/distance.js";
import { estimateDriverFeeBreakdown } from "../../helpers/driverPricing.js";
import orderRepo from "../repositories/orderRepository.js";

const round2 = (value) => Math.round(value * 100) / 100;

async function couponDiscount(db, order, deliveryFee, commissionAmount) {
  if (order.discount_kind !== "coupon" || !order.coupon_redemption_id) return 0;
  const { rows } = await db(
    `SELECT c.covers_service
     FROM coupon_redemptions cr
     JOIN coupons c ON c.id = cr.coupon_id
     WHERE cr.id = $1`,
    [order.coupon_redemption_id]
  );
  if (!rows.length) return 0;
  const commission = Number(commissionAmount) || 0;
  return round2(rows[0].covers_service ? commission + deliveryFee : deliveryFee);
}

function estimateOrderDelivery(order) {
  const storeLat = Number(order?.business_address?.latitude);
  const storeLng = Number(order?.business_address?.longitude);
  const customerLat = Number(order?.latitude);
  const customerLng = Number(order?.longitude);
  if (
    !Number.isFinite(storeLat) ||
    !Number.isFinite(storeLng) ||
    !Number.isFinite(customerLat) ||
    !Number.isFinite(customerLng)
  ) {
    return { total: 0, risk_fee: 0, risk_rate: null };
  }
  const distanceKm = haversine(storeLat, storeLng, customerLat, customerLng);
  return estimateDriverFeeBreakdown(distanceKm, {
    subtotal: order.subtotal,
    mode: order.commission_mode,
  });
}

async function recalculateOrderTotals(
  db,
  order,
  { deliveryFee, riskFeeRate, riskFeeAmount, estimated, driverWaitBonusPoints } = {}
) {
  const mode = normalizeCommissionMode(order.commission_mode);
  const isDriverRisk = mode === COMMISSION_MODES.DRIVER_RISK;
  const fee = round2(Math.max(0, Number(deliveryFee) || 0));
  const subtotal = Number(order.subtotal) || 0;
  const commission = isDriverRisk ? 0 : Number(order.commission_amount) || 0;
  const risk =
    isDriverRisk
      ? round2(
          Math.max(
            0,
            Number(
              riskFeeAmount ??
                (deliveryFee !== undefined ? 0 : order.risk_fee_amount)
            ) || 0
          )
        )
      : 0;
  const riskRate =
    isDriverRisk && risk > 0
      ? riskFeeRate ?? order.risk_fee_rate ?? null
      : null;
  const discountAmount = await couponDiscount(db, order, fee, commission);
  const total = round2(subtotal + commission + fee - discountAmount);
  return orderRepo.updateTotals(db, order.id, {
    items_count: order.items_count,
    subtotal,
    delivery_fee: fee,
    total,
    commission_amount: commission,
    commission_rate: isDriverRisk ? null : order.commission_rate,
    commission_mode: mode,
    risk_fee_rate: riskRate,
    risk_fee_amount: risk,
    delivery_fee_estimated: estimated === true,
    driver_wait_bonus_points:
      driverWaitBonusPoints === undefined
        ? Number(order.driver_wait_bonus_points) || 0
        : Number(driverWaitBonusPoints) || 0,
    business_commission_rate: order.business_commission_rate ?? null,
    business_commission_amount: Number(order.business_commission_amount) || 0,
    reputation_amount: order.reputation_amount,
    pricing_mode: order.pricing_mode,
    address_id: order.address_id,
    discount_amount: discountAmount,
    discount_kind: order.discount_kind,
    coupon_redemption_id: order.coupon_redemption_id,
  });
}

export { recalculateOrderTotals, couponDiscount, estimateOrderDelivery };
export default { recalculateOrderTotals, couponDiscount, estimateOrderDelivery };
