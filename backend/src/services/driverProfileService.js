import {
  normalizeDriverPricing,
  validateDriverPricing,
} from "../../helpers/driverPricing.js";
import { levelProgress } from "../../helpers/driverReputation.js";
import { expireStalledOrders } from "./driverExpiryService.js";
import driverAutoAssignService from "./driverAutoAssignService.js";
import { countActiveOrders, toNum } from "./driverShared.js";
import { NotFoundError } from "../errors/AppError.js";
import driverRepo from "../repositories/driverRepository.js";
import officeRepo from "../repositories/officeRepository.js";
import settingsRepo from "../repositories/settingsRepository.js";

async function getProfile(db, uid) {
  await expireStalledOrders(db);
  const driver = await driverRepo.findByUserId(db, uid);
  const pricing = normalizeDriverPricing(driver || {});
  const config = await settingsRepo.getDriverConfig(db);
  const progress = levelProgress(driver?.level_points ?? 0);
  return {
    active: Boolean(driver?.active),
    is_available: Boolean(driver?.is_available),
    base_latitude: driver?.base_latitude ?? null,
    base_longitude: driver?.base_longitude ?? null,
    service_radius_km: pricing.service_radius_km,
    radius_km: pricing.service_radius_km,
    delivery_block_meters: pricing.delivery_block_meters,
    delivery_block_price: pricing.delivery_block_price,
    risk_fee_pct: pricing.risk_fee_pct,
    commission_pct: pricing.risk_fee_pct,
    commission_blocked: Boolean(driver?.commission_blocked),
    offer_timeout_minutes: await settingsRepo.getDriverOfferTimeoutMinutes(db),
    level: progress.level,
    level_points: progress.levelPoints,
    level_floor_points: progress.levelFloorPoints,
    next_level_points: progress.nextLevelPoints,
    points_to_next_level: progress.pointsToNextLevel,
    rating_average:
      driver?.rating_average === null || driver?.rating_average === undefined
        ? null
        : Number(driver.rating_average),
    rating_count: Number(driver?.rating_count) || 0,
    max_active_orders: config.maxActiveOrders,
    active_orders_count: await countActiveOrders(db, uid),
    offices: await officeRepo.findActive(db),
  };
}

async function setAvailability(db, uid, payload) {
  const fields = {};
  if (payload.is_available !== undefined) fields.is_available = payload.is_available === true;

  const lat = toNum(payload.base_latitude);
  const lng = toNum(payload.base_longitude);
  if (lat !== null) fields.base_latitude = lat;
  if (lng !== null) fields.base_longitude = lng;

  const updated = await driverRepo.updateAvailability(db, uid, fields);
  if (fields.is_available === true && updated?.is_available) {
    try {
      await driverAutoAssignService.offerPendingOrderToDriver(db, updated);
    } catch (err) {
      console.error(`[driver-auto-assign] ${err.message}`);
    }
  }
  const pricing = normalizeDriverPricing(updated || {});
  return {
    active: Boolean(updated?.active),
    is_available: Boolean(updated?.is_available),
    base_latitude: updated?.base_latitude ?? null,
    base_longitude: updated?.base_longitude ?? null,
    service_radius_km: pricing.service_radius_km,
    radius_km: pricing.service_radius_km,
    delivery_block_meters: pricing.delivery_block_meters,
    delivery_block_price: pricing.delivery_block_price,
    risk_fee_pct: pricing.risk_fee_pct,
    commission_pct: pricing.risk_fee_pct,
  };
}

async function setZone(db, uid, payload) {
  const driver = await driverRepo.findByUserId(db, uid);
  if (!driver) throw new NotFoundError("Repartidor no encontrado");

  const pricing = validateDriverPricing({
    service_radius_km: payload.service_radius_km ?? driver.service_radius_km,
    delivery_block_meters:
      payload.delivery_block_meters ?? driver.delivery_block_meters,
    delivery_block_price:
      payload.delivery_block_price ?? driver.delivery_block_price,
    risk_fee_pct:
      payload.risk_fee_pct ?? payload.commission_pct ?? driver.risk_fee_pct,
  });

  const lat = toNum(payload.base_latitude);
  const lng = toNum(payload.base_longitude);
  const fields = { ...pricing };
  if (lat !== null) fields.base_latitude = lat;
  if (lng !== null) fields.base_longitude = lng;

  await driverRepo.updateZone(db, uid, fields);
  return getProfile(db, uid);
}

export { getProfile, setAvailability, setZone };
export default { getProfile, setAvailability, setZone };
