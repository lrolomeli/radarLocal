import orderRepo from "../repositories/orderRepository.js";
import superAlerts from "./superAlerts.js";
import { isTelegramConfigured } from "../../helpers/telegram.js";

const safeNotify = async (promise) => {
  try {
    await promise;
  } catch (err) {
    console.error(`[notify] ${err.message}`);
  }
};

const thresholdMinutes = () => {
  const minutes = Number(process.env.ORDER_PENDING_ALERT_MINUTES);
  return Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes) : 0;
};

async function alertUnacceptedOrders(db) {
  if (!isTelegramConfigured()) return 0;
  const minutes = thresholdMinutes();
  if (!minutes) return 0;

  const { rows } = await db(
    `SELECT id FROM orders
     WHERE status = 'pending'
       AND driver_id IS NULL
       AND created_at < now() - make_interval(mins => $1::int)
       AND (alerted_pending_at IS NULL OR alerted_pending_at < updated_at)`,
    [minutes]
  );

  let alerted = 0;
  for (const row of rows) {
    const full = await orderRepo.findById(db, row.id);
    if (!full) continue;
    await safeNotify(superAlerts.notifyUnacceptedOrder(db, full, minutes));
    await db("UPDATE orders SET alerted_pending_at = now() WHERE id = $1", [row.id]);
    alerted++;
  }
  return alerted;
}

export { alertUnacceptedOrders, thresholdMinutes };
export default { alertUnacceptedOrders };
