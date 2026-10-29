import {
  normalizeDriverPricing,
  validateDriverPricing,
} from "../../helpers/driverPricing.js";
import { levelFromPoints, maxEarningsForLevel } from "../../helpers/driverReputation.js";
import { expireStalledOrders } from "./driverExpiryService.js";
import { countActiveOrders, toNum } from "./driverShared.js";
import { higherLevelDrivers } from "./driverReputationService.js";
import { NotFoundError } from "../errors/AppError.js";
import driverRepo from "../repositories/driverRepository.js";
import officeRepo from "../repositories/officeRepository.js";
import settingsRepo from "../repositories/settingsRepository.js";

async function getProfile(db, uid) {
  await expireStalledOrders(db);
  const driver = await driverRepo.findByUserId(db, uid);
  const pricing = normalizeDriverPricing(driver || {});
  const config = await settingsRepo.getDriverConfig(db);
  const level = levelFromPoints(driver?.reputation_points ?? 0, config);
  const higherDrivers = await higherLevelDrivers(db, uid, level, config);
  const blockedUntil = driver?.blocked_until ? new Date(driver.blocked_until) : null;
  const blocked = Boolean(blockedUntil && blockedUntil > new Date());
  return {
    active: Boolean(driver?.active),
    is_available: Boolean(driver?.is_available),
    base_latitude: driver?.base_latitude ?? null,
    base_longitude: driver?.base_longitude ?? null,
    service_radius_km: pricing.service_radius_km,
    radius_km: pricing.service_radius_km,
    delivery_base_fee: pricing.delivery_base_fee,
    delivery_price_per_km: pricing.delivery_price_per_km,
    delivery_distance_factor: pricing.delivery_distance_factor,
    delivery_min_fee: pricing.delivery_min_fee,
    delivery_max_fee: pricing.delivery_max_fee,
    offer_timeout_minutes: await settingsRepo.getDriverOfferTimeoutMinutes(db),
    reputation_points: Number(driver?.reputation_points) || 0,
    reputation_level: level,
    max_earnings: higherDrivers.length ? maxEarningsForLevel(level) : null,
    max_active_orders: config.maxActiveOrders,
    active_orders_count: await countActiveOrders(db, uid),
    offices: await officeRepo.findActive(db),
    blocked,
    blocked_until: blocked ? blockedUntil : null,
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
  const pricing = normalizeDriverPricing(updated || {});
  return {
    active: Boolean(updated?.active),
    is_available: Boolean(updated?.is_available),
    base_latitude: updated?.base_latitude ?? null,
    base_longitude: updated?.base_longitude ?? null,
    service_radius_km: pricing.service_radius_km,
    radius_km: pricing.service_radius_km,
  };
}

async function setZone(db, uid, payload) {
  const driver = await driverRepo.findByUserId(db, uid);
  if (!driver) throw new NotFoundError("Repartidor no encontrado");

  const pricing = validateDriverPricing({
    service_radius_km: payload.service_radius_km ?? driver.service_radius_km,
    delivery_base_fee: payload.delivery_base_fee ?? driver.delivery_base_fee,
    delivery_price_per_km: payload.delivery_price_per_km ?? driver.delivery_price_per_km,
    delivery_distance_factor:
      payload.delivery_distance_factor ?? driver.delivery_distance_factor,
    delivery_min_fee: payload.delivery_min_fee ?? driver.delivery_min_fee,
    delivery_max_fee:
      payload.delivery_max_fee === undefined ? driver.delivery_max_fee : payload.delivery_max_fee,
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
