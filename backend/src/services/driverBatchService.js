import { emitOrder, serializeOrder } from "./orderEvents.js";
import notificationService from "./notificationService.js";
import orderRepo from "../repositories/orderRepository.js";
import { ConflictError, ValidationError } from "../errors/AppError.js";

const safeNotify = async (promise) => {
  try {
    await promise;
  } catch (err) {
    console.error(`[notify] ${err.message}`);
  }
};

async function atStoreBatch(db, user, businessId) {
  const id = parseInt(businessId, 10);
  if (!id) throw new ValidationError("Negocio inválido", "invalid_business");

  const { rows } = await db(
    `UPDATE orders
     SET status = 'at_store', at_store_at = now(), updated_at = now()
     WHERE driver_id = $1 AND business_id = $2 AND status = 'accepted'
     RETURNING id`,
    [user.uid, id]
  );
  if (!rows.length) {
    throw new ConflictError("No tienes pedidos aceptados de este negocio", "no_accepted_orders");
  }

  const updated = [];
  for (const row of rows) {
    const full = await orderRepo.findById(db, row.id);
    emitOrder(full, "order_status_changed");
    await safeNotify(notificationService.notifyOrderStatusChanged(db, full, { actorUid: user.uid }));
    updated.push(serializeOrder(full));
  }
  return updated;
}

export { atStoreBatch };
export default { atStoreBatch };
