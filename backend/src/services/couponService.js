import { ValidationError, ConflictError } from "../errors/AppError.js";
import couponRepo from "../repositories/couponRepository.js";
import orderRepo from "../repositories/orderRepository.js";
import settingsRepo from "../repositories/settingsRepository.js";

const normalizeCode = (code) => String(code || "").trim().toUpperCase();

const isExpired = (coupon) =>
  Boolean(coupon?.expires_at) && new Date(coupon.expires_at) <= new Date();

function decorateRedemption(row) {
  const expired = Boolean(row.expires_at) && new Date(row.expires_at) <= new Date();
  return {
    id: row.id,
    status: expired && row.status === "available" ? "expired" : row.status,
    code: row.code,
    description: row.description || "",
    business_id: row.business_id ?? null,
    business_name: row.business_name || null,
    business_slug: row.business_slug || null,
    covers_service: row.covers_service === true,
    system_kind: row.system_kind || null,
    expires_at: row.expires_at || null,
    redeemed_at: row.redeemed_at,
    used_at: row.used_at || null,
    order_id: row.order_id || null,
  };
}

async function redeem(db, user, code) {
  const normalized = normalizeCode(code);
  if (!normalized) throw new ValidationError("Ingresa un código de cupón", "coupon_code_required");

  const coupon = await couponRepo.findCouponByCode(db, normalized);
  if (!coupon || !coupon.active) {
    throw new ValidationError("El cupón no es válido", "coupon_invalid");
  }
  if (coupon.system_kind) {
    throw new ValidationError(
      "Este cupón se otorga automáticamente, no requiere código",
      "coupon_not_redeemable"
    );
  }
  if (isExpired(coupon)) {
    throw new ValidationError("Este cupón ya expiró", "coupon_expired");
  }

  const existing = await couponRepo.findRedemptionByUserAndCoupon(db, user.uid, coupon.id);
  if (existing) {
    throw new ConflictError("Ya canjeaste este cupón", "coupon_already_redeemed");
  }

  const redemption = await couponRepo.createRedemption(db, { couponId: coupon.id, userId: user.uid });
  return {
    id: redemption.id,
    code: coupon.code,
    description: coupon.description || "",
    business_id: coupon.business_id ?? null,
    expires_at: coupon.expires_at || null,
  };
}

async function grantWelcome(db, userId) {
  const coupon = await couponRepo.findSystemCoupon(db, "welcome");
  if (!coupon) return null;
  const existing = await couponRepo.findRedemptionByUserAndCoupon(db, userId, coupon.id);
  if (existing) return null;
  await couponRepo.createRedemption(db, { couponId: coupon.id, userId });
  return { code: coupon.code, description: coupon.description || "" };
}

async function grantLoyalty(db, userId) {
  const coupon = await couponRepo.findSystemCoupon(db, "loyalty");
  if (!coupon) return null;

  const everyOrders = await settingsRepo.getLoyaltyCouponOrders(db);
  const delivered = await orderRepo.countDeliveredByUser(db, userId);
  const earned = Math.floor(delivered / everyOrders);
  if (earned <= 0) return null;

  const granted = await couponRepo.countRedemptionsForCouponUser(db, coupon.id, userId);
  let last = null;
  for (let i = granted; i < earned; i += 1) {
    last = await couponRepo.createRedemption(db, { couponId: coupon.id, userId });
  }
  return last;
}

async function listMine(db, user) {
  const rows = await couponRepo.listRedemptionsByUser(db, user.uid);
  return rows.map(decorateRedemption);
}

const listAvailableForBusiness = (db, userId, businessId, { excludeOrderId = null } = {}) =>
  couponRepo.listAvailableForBusiness(db, userId, businessId, { excludeOrderId });

async function syncOrderDiscount(q, previousOrder, couponRedemptionId, orderId) {
  const previousId = previousOrder?.coupon_redemption_id || null;
  const nextId = couponRedemptionId || null;
  if (previousId && previousId !== nextId) {
    await couponRepo.restore(q, previousId);
  }
  if (nextId && nextId !== previousId) {
    await couponRepo.markUsed(q, nextId, orderId);
  }
}

async function restoreForOrder(q, order) {
  if (order?.coupon_redemption_id) {
    await couponRepo.restore(q, order.coupon_redemption_id);
  }
}

export {
  normalizeCode,
  redeem,
  grantWelcome,
  grantLoyalty,
  listMine,
  listAvailableForBusiness,
  syncOrderDiscount,
  restoreForOrder,
};
export default {
  normalizeCode,
  redeem,
  grantWelcome,
  grantLoyalty,
  listMine,
  listAvailableForBusiness,
  syncOrderDiscount,
  restoreForOrder,
};
