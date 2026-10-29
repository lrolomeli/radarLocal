import {
  computeDriverFee,
  driverCoversOrder,
  driverRouteDistances,
} from "../../helpers/driverPricing.js";
import { reputationLevel } from "../../helpers/reputation.js";
import { levelFromPoints, maxEarningsForLevel } from "../../helpers/driverReputation.js";
import { publish } from "./eventsService.js";
import { driverOrderSummary } from "./orderEvents.js";
import { expireDriverOffers } from "./driverExpiryService.js";
import { toSummary } from "./driverSummary.js";
import { notifyDriverRequested } from "./driverNotificationService.js";
import {
  higherLevelDrivers,
  hasHigherInZone,
} from "./driverReputationService.js";
import {
  activeBusinessIds,
  isBlocked,
  safeNotify,
  toNum,
} from "./driverShared.js";
import driverRepo from "../repositories/driverRepository.js";
import orderRepo from "../repositories/orderRepository.js";
import settingsRepo from "../repositories/settingsRepository.js";
import userRepo from "../repositories/userRepository.js";

async function notifyDriverSelected(db, order, driverId) {
  const driver = await driverRepo.findByUserId(db, driverId);
  if (!driver) return;
  const profile = await userRepo.findByUid(db, driverId);
  const recipient = {
    ...driver,
    user_id: driver.user_id,
    email: profile?.email,
    first_name: profile?.first_name,
    last_name: profile?.last_name,
  };
  publish(`driver:${driverId}`, "order_available", { order: driverOrderSummary(order) });
  await safeNotify(notifyDriverRequested(db, order, recipient));
}

async function buildSummaries(db, uid, { onlyRequested = false } = {}) {
  await expireDriverOffers(db);
  const driver = await driverRepo.findByUserId(db, uid);
  if (!driver || !driver.active || !driver.is_available) return [];
  if (await isBlocked(db, uid)) return [];

  const baseLat = toNum(driver.base_latitude);
  const baseLng = toNum(driver.base_longitude);
  if (baseLat === null || baseLng === null) return [];

  const reputation = await settingsRepo.getReputationConfig(db);
  const driverConfig = await settingsRepo.getDriverConfig(db);
  const level = levelFromPoints(driver.reputation_points, driverConfig);
  const maxEarnings = maxEarningsForLevel(level);
  const higherDrivers = await higherLevelDrivers(db, uid, level, driverConfig);

  const pending = await orderRepo.findAll(db, {
    status: "pending",
    fulfillmentChannel: "aytencargo",
  });
  const candidates = pending
    .filter((order) => !order.driver_id)
    .filter((order) =>
      onlyRequested
        ? order.requested_driver_id === uid
        : !order.requested_driver_id || order.requested_driver_id === uid
    )
    .filter((order) => driverCoversOrder(driver, order));

  const summaries = [];
  const batchBusinesses = await activeBusinessIds(db, uid);
  for (const order of candidates) {
    const points = Number(order.client_reputation_points) || 0;
    const route = driverRouteDistances(driver, order);
    const estimatedFee = route ? computeDriverFee(driver, route.total_km) : 0;
    const summary = await toSummary(
      db,
      order,
      driver,
      { level: reputationLevel(points, reputation) },
      { deliveryFeeOverride: estimatedFee }
    );
    if (summary.earnings <= maxEarnings || !hasHigherInZone(higherDrivers, order)) {
      summaries.push({
        ...summary,
        requested_to_me: order.requested_driver_id === uid,
        from_current_business: batchBusinesses.has(order.business_id),
        offer_expires_at: order.driver_offer_expires_at || null,
      });
    }
  }

  if (onlyRequested) {
    summaries.sort(
      (a, b) =>
        new Date(a.offer_expires_at || 0).getTime() -
        new Date(b.offer_expires_at || 0).getTime()
    );
  }
  return summaries;
}

const listRequests = (db, uid) => buildSummaries(db, uid, { onlyRequested: true });

const listAvailable = (db, uid) => buildSummaries(db, uid, { onlyRequested: false });

export { listRequests, listAvailable, notifyDriverSelected };
export default { listRequests, listAvailable, notifyDriverSelected };
