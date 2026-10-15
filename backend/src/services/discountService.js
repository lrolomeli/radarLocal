import couponService from "./couponService.js";
import { ValidationError } from "../errors/AppError.js";

const round2 = (value) => Math.round(value * 100) / 100;

async function resolveDiscount(
  db,
  user,
  { businessId, commissionAmount, deliveryFee, payload = {}, excludeOrderId = null }
) {
  const availableCoupons = await couponService.listAvailableForBusiness(db, user.uid, businessId, {
    excludeOrderId,
  });

  const requested = payload.discount || null;
  const result = {
    availableCoupons,
    discountKind: null,
    discountAmount: 0,
    couponRedemptionId: null,
  };

  if (requested?.kind === "coupon") {
    const redemptionId = parseInt(requested.redemption_id, 10);
    const redemption = availableCoupons.find((row) => Number(row.id) === redemptionId);
    if (!redemption) {
      throw new ValidationError("El cupón no es válido para este pedido", "coupon_invalid");
    }
    result.discountKind = "coupon";
    result.couponRedemptionId = redemption.id;
    result.discountAmount = round2(
      redemption.covers_service ? commissionAmount + deliveryFee : deliveryFee
    );
  }

  return result;
}

export { resolveDiscount };
export default { resolveDiscount };
