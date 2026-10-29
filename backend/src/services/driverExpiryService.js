import { broadcastDrivers, emitOrder } from "./orderEvents.js";
import notificationService from "./notificationService.js";
import superAlerts from "./superAlerts.js";
import suspensionNotifications from "./suspensionNotifications.js";
import { estimateOrderDelivery, recalculateOrderTotals } from "./orderPricingService.js";
import driverAutoAssignService from "./driverAutoAssignService.js";
import { penalizeLevelPoints } from "./driverLevelService.js";
import { STALLABLE_ORDER_STATUSES, safeNotify } from "./driverShared.js";
import orderRepo from "../repositories/orderRepository.js";
import settingsRepo from "../repositories/settingsRepository.js";

async function expireDriverOffers(db) {
  const { rows: expired } = await db(
    `SELECT id, requested_driver_id FROM orders
     WHERE status = 'pending'
       AND driver_id IS NULL
       AND requested_driver_id IS NOT NULL
       AND driver_offer_expires_at IS NOT NULL
       AND driver_offer_expires_at < now()`
  );
  let count = 0;
  for (const row of expired) {
    const { rows: won } = await db(
      `UPDATE orders
       SET requested_driver_id = NULL, driver_offer_expires_at = NULL,
           auto_assign = true, updated_at = now()
       WHERE id = $1 AND requested_driver_id = $2 AND status = 'pending'
         AND driver_id IS NULL
       RETURNING id`,
      [row.id, row.requested_driver_id]
    );
    if (!won.length) continue;
    const before = await orderRepo.findById(db, row.id);
    if (!before) continue;
    const estimate = estimateOrderDelivery(before);
    await recalculateOrderTotals(db, before, {
      deliveryFee: estimate.total,
      riskFeeRate: estimate.risk_rate,
      riskFeeAmount: estimate.risk_fee,
      estimated: true,
      driverWaitBonusPoints: 0,
    });
    let full = await orderRepo.findById(db, row.id);
    if (!full) continue;
    count++;
    emitOrder(full, "order_status_changed");
    await safeNotify(notificationService.notifyOrderWaitingDriver(db, full));
    await safeNotify(superAlerts.notifyNoDriverAvailable(db, full));
    const offered = await driverAutoAssignService.offerOrderToNextDriver(db, full, {
      excludeDriverId: row.requested_driver_id,
    });
    if (offered) {
      full = offered;
      emitOrder(full, "order_status_changed");
    }
  }
  if (count) broadcastDrivers();
  return count;
}

async function expireStalledOrders(db) {
  await expireDriverOffers(db);
  const minutes = await settingsRepo.getStallTimeoutMinutes(db);
  const { rows: stalled } = await db(
    `SELECT id, driver_id FROM orders
     WHERE status = ANY($1::text[])
       AND driver_id IS NOT NULL
       AND updated_at < now() - make_interval(mins => $2::int)`,
    [STALLABLE_ORDER_STATUSES, Math.round(minutes)]
  );
  if (!stalled.length) return 0;

  let expired = 0;
  for (const row of stalled) {
    const { rows: won } = await db(
      `UPDATE orders
       SET driver_id = NULL, status = 'pending', accepted_at = NULL,
           requested_driver_id = NULL, driver_offer_expires_at = NULL,
           at_store_at = NULL, on_the_way_at = NULL, arrived_at = NULL,
           auto_assign = true, updated_at = now()
       WHERE id = $1 AND driver_id = $2 AND status = ANY($3::text[])
         AND updated_at < now() - make_interval(mins => $4::int)
       RETURNING id`,
      [row.id, row.driver_id, STALLABLE_ORDER_STATUSES, Math.round(minutes)]
    );
    if (!won.length) continue;
    expired++;
    await penalizeLevelPoints(db, row.driver_id, 20);
    const before = await orderRepo.findById(db, row.id);
    if (!before) continue;
    const estimate = estimateOrderDelivery(before);
    await recalculateOrderTotals(db, before, {
      deliveryFee: estimate.total,
      riskFeeRate: estimate.risk_rate,
      riskFeeAmount: estimate.risk_fee,
      estimated: true,
      driverWaitBonusPoints: 0,
    });
    let full = await orderRepo.findById(db, row.id);
    if (!full) continue;
    emitOrder(full, "order_status_changed");
    await safeNotify(notificationService.notifyOrderWaitingDriver(db, full));
    await safeNotify(suspensionNotifications.notifyDriverOrderExpired(db, row.driver_id, full));
    await safeNotify(superAlerts.notifyOrderReleased(db, full));
    const offered = await driverAutoAssignService.offerOrderToNextDriver(db, full, {
      excludeDriverId: row.driver_id,
    });
    if (offered) {
      full = offered;
      emitOrder(full, "order_status_changed");
    }
  }
  if (expired) broadcastDrivers();
  return expired;
}

export { expireDriverOffers, expireStalledOrders };
export default { expireDriverOffers, expireStalledOrders };
