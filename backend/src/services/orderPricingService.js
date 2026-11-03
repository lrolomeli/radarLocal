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
  return estimateDriverFeeBreakdown(distanceKm, { subtotal: order.subtotal });
}

async function recalculateOrderTotals(
  db,
  order,
  { deliveryFee, riskFeeRate, riskFeeAmount, estimated, driverWaitBonusPoints } = {}
) {
  const fee = round2(Math.max(0, Number(deliveryFee) || 0));
  const subtotal = Number(order.subtotal) || 0;
  const platformFee =
    Number(order.platform_fee_amount ?? order.commission_amount) || 0;
  const risk = round2(
    Math.max(
      0,
      Number(riskFeeAmount ?? (deliveryFee !== undefined ? 0 : order.risk_fee_amount)) || 0
    )
  );
  const riskRate = risk > 0 ? riskFeeRate ?? order.risk_fee_rate ?? null : null;
  const discountAmount = await couponDiscount(db, order, fee, platformFee);
  const total = round2(subtotal + fee + platformFee - discountAmount);
  return orderRepo.updateTotals(db, order.id, {
    items_count: order.items_count,
    subtotal,
    delivery_fee: fee,
    service_amount: fee,
    total,
    commission_amount: platformFee,
    commission_rate: order.platform_fee_rate ?? order.commission_rate,
    commission_mode: "driver_risk",
    risk_fee_rate: riskRate,
    risk_fee_amount: risk,
    platform_fee_rate: order.platform_fee_rate ?? order.commission_rate,
    platform_fee_amount: platformFee,
    fulfiller_type: order.fulfiller_type ?? null,
    fulfiller_id: order.fulfiller_id ?? order.driver_id ?? null,
    delivery_fee_estimated: estimated === true,
    driver_wait_bonus_points:
      driverWaitBonusPoints === undefined
        ? Number(order.driver_wait_bonus_points) || 0
        : Number(driverWaitBonusPoints) || 0,
    business_commission_rate: null,
    business_commission_amount: 0,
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
