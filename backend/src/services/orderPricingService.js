import orderRepo from "../repositories/orderRepository.js";

const round2 = (value) => Math.round(value * 100) / 100;

async function couponDiscount(db, order, deliveryFee) {
  if (order.discount_kind !== "coupon" || !order.coupon_redemption_id) return 0;
  const { rows } = await db(
    `SELECT c.covers_service
     FROM coupon_redemptions cr
     JOIN coupons c ON c.id = cr.coupon_id
     WHERE cr.id = $1`,
    [order.coupon_redemption_id]
  );
  if (!rows.length) return 0;
  const commission = Number(order.commission_amount) || 0;
  return round2(rows[0].covers_service ? commission + deliveryFee : deliveryFee);
}

async function recalculateOrderTotals(db, order, { deliveryFee } = {}) {
  const fee = round2(Math.max(0, Number(deliveryFee) || 0));
  const subtotal = Number(order.subtotal) || 0;
  const commission = Number(order.commission_amount) || 0;
  const discountAmount = await couponDiscount(db, order, fee);
  const total = round2(subtotal + commission + fee - discountAmount);
  return orderRepo.updateTotals(db, order.id, {
    items_count: order.items_count,
    subtotal,
    delivery_fee: fee,
    total,
    commission_amount: commission,
    commission_rate: order.commission_rate,
    reputation_amount: order.reputation_amount,
    pricing_mode: order.pricing_mode,
    address_id: order.address_id,
    discount_amount: discountAmount,
    discount_kind: order.discount_kind,
    coupon_redemption_id: order.coupon_redemption_id,
  });
}

export { recalculateOrderTotals, couponDiscount };
export default { recalculateOrderTotals, couponDiscount };
