import orderRepo from "../repositories/orderRepository.js";
import productRepo from "../repositories/productRepository.js";
import { ForbiddenError, NotFoundError, ValidationError } from "../errors/AppError.js";

async function isBusinessAdmin(db, uid, businessId) {
  const { rows } = await db(
    `SELECT 1 FROM business_members m
     JOIN users u ON u.uid = m.user_id
     WHERE m.user_id = $1 AND m.business_id = $2 AND m.role = 'admin'`,
    [uid, businessId]
  );
  return rows.length > 0;
}

async function loadOrderForUser(db, user, orderId, { requireOwnership = false } = {}) {
  const id = parseInt(orderId, 10);
  if (!id) throw new ValidationError("Pedido inválido", "invalid_order");

  const { rows: flags } = await db("SELECT is_super_admin FROM users WHERE uid = $1", [user.uid]);
  const isSuper = Boolean(flags[0]?.is_super_admin);

  const order = await orderRepo.findById(db, id);
  if (!order) throw new NotFoundError("Pedido no encontrado");

  const isOwner = order.user_id === user.uid;
  if (requireOwnership && !isOwner) {
    throw new ForbiddenError("Este pedido no es tuyo", "not_your_order");
  }

  if (!isOwner && !isSuper && !(await isBusinessAdmin(db, user.uid, order.business_id))) {
    throw new ForbiddenError("No tienes acceso a este pedido", "forbidden");
  }
  return { order, isSuper, isOwner };
}

async function applyStock(q, businessId, items, direction) {
  for (const item of items || []) {
    if (!item.stock_tracked) continue;
    if (direction === "decrement") {
      const ok = await productRepo.decrementStock(q, businessId, item.product_id, item.quantity);
      if (!ok) {
        throw new ValidationError(`"${item.name}" no tiene suficiente existencia`, "insufficient_stock");
      }
    } else {
      await productRepo.restoreStock(q, item.product_id, item.quantity);
    }
  }
}

export { isBusinessAdmin, loadOrderForUser, applyStock };
export default { isBusinessAdmin, loadOrderForUser, applyStock };
