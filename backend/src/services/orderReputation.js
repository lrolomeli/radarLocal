import { reputationLevel, reputationLimit } from "../../helpers/reputation.js";
import { ForbiddenError } from "../errors/AppError.js";
import settingsRepo from "../repositories/settingsRepository.js";
import orderRepo from "../repositories/orderRepository.js";
import userRepo from "../repositories/userRepository.js";

export const ACTIVE_ORDER_STATUSES = ["pending", "accepted", "at_store", "on_the_way", "arrived"];

export const REPUTATION_LIMIT_MESSAGE =
  "Tienes pedidos sin pagar que alcanzan tu límite de compra. Completa tus pedidos para poder comprar más";

async function getReputation(db, uid, { excludeOrderId = null } = {}) {
  const user = await userRepo.findByUid(db, uid);
  const config = await settingsRepo.getReputationConfig(db);
  const outstanding = await orderRepo.sumActiveSubtotal(db, uid, {
    statuses: ACTIVE_ORDER_STATUSES,
    excludeOrderId,
  });
  const points = Number(user?.reputation_points) || 0;
  const level = reputationLevel(points, config);
  const limit = reputationLimit(level, config);
  const used = Number(outstanding) || 0;
  const available = Math.max(0, Math.round((limit - used) * 100) / 100);
  return { points, level, limit, outstanding: used, available };
}

async function assertWithinReputationLimit(db, uid, subtotal, { excludeOrderId = null } = {}) {
  const reputation = await getReputation(db, uid, { excludeOrderId });
  if (reputation.outstanding + subtotal > reputation.limit) {
    throw new ForbiddenError(REPUTATION_LIMIT_MESSAGE, "reputation_limit");
  }
  return reputation;
}

export { getReputation, assertWithinReputationLimit };
export default { getReputation, assertWithinReputationLimit, ACTIVE_ORDER_STATUSES };
