import { ACTIVE_ORDER_STATUSES } from "./orderReputation.js";
import couponService from "./couponService.js";
import settingsRepo from "../repositories/settingsRepository.js";
import userRepo from "../repositories/userRepository.js";
import orderRepo from "../repositories/orderRepository.js";
import { ValidationError } from "../errors/AppError.js";

const round2 = (value) => Math.round(value * 100) / 100;

async function isPromoAvailable(db, user, { excludeOrderId, existingOrder }) {
  const enabled = await settingsRepo.getFirstOrderPromoEnabled(db);
  if (!enabled) return false;
  const userRow = await userRepo.findByUid(db, user.uid);
  if (!userRow?.first_order_promo_available) return false;
  if (existingOrder?.discount_kind === "first_order") return true;
  const otherPromo = await orderRepo.findActivePromoOrder(db, user.uid, {
    statuses: ACTIVE_ORDER_STATUSES,
    excludeOrderId,
  });
  return !otherPromo;
}

async function resolveDiscount(
  db,
  user,
  { businessId, commissionAmount, deliveryFee, payload = {}, excludeOrderId = null, existingOrder = null }
) {
  const promoAvailable = await isPromoAvailable(db, user, { excludeOrderId, existingOrder });
  const availableCoupons = await couponService.listAvailableForBusiness(db, user.uid, businessId, {
    excludeOrderId,
  });

  const requested = payload.discount || null;
  const result = {
    promoAvailable,
    availableCoupons,
    discountKind: null,
    discountAmount: 0,
    couponRedemptionId: null,
  };

  const wantsPromo = requested ? requested.kind === "first_order" : promoAvailable;
  if (wantsPromo && promoAvailable) {
    result.discountKind = "first_order";
    result.discountAmount = round2(commissionAmount + deliveryFee);
  } else if (requested?.kind === "coupon") {
    const redemptionId = parseInt(requested.redemption_id, 10);
    const redemption = availableCoupons.find((row) => Number(row.id) === redemptionId);
    if (!redemption) {
      throw new ValidationError("El cupón no es válido para este pedido", "coupon_invalid");
    }
    result.discountKind = "coupon";
    result.couponRedemptionId = redemption.id;
    result.discountAmount = deliveryFee;
  }

  return result;
}

export { resolveDiscount };
export default { resolveDiscount };
