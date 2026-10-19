import { haversine } from "../../helpers/distance.js";
import { commissionShare } from "../../helpers/driverReputation.js";
import settingsRepo from "../repositories/settingsRepository.js";

const toNum = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
};

const round2 = (n) => Math.round(n * 100) / 100;

export const distanceFromBase = (driver, order) => {
  const lat = toNum(driver?.base_latitude);
  const lng = toNum(driver?.base_longitude);
  const orderLat = toNum(order.latitude);
  const orderLng = toNum(order.longitude);
  if (lat === null || lng === null || orderLat === null || orderLng === null) return null;
  return haversine(lat, lng, orderLat, orderLng);
};

export async function earningsBreakdown(db, order) {
  const config = await settingsRepo.getDriverConfig(db);
  const deliveryFee = Number(order.delivery_fee) || 0;
  const commission = commissionShare(order.commission_amount, config.commissionShare);
  return {
    delivery_fee: deliveryFee,
    commission,
    total: Math.round((deliveryFee + commission) * 100) / 100,
  };
}

export async function toSummary(db, order, driver, reputation) {
  const storeLat = toNum(order.business_address?.latitude);
  const storeLng = toNum(order.business_address?.longitude);
  const customerLat = toNum(order.latitude);
  const customerLng = toNum(order.longitude);
  const driverLat = toNum(driver?.base_latitude);
  const driverLng = toNum(driver?.base_longitude);

  const distanceToStore =
    driverLat === null || driverLng === null || storeLat === null || storeLng === null
      ? null
      : haversine(driverLat, driverLng, storeLat, storeLng);
  const distanceToCustomer =
    storeLat === null || storeLng === null || customerLat === null || customerLng === null
      ? null
      : haversine(storeLat, storeLng, customerLat, customerLng);
  const earnings = await earningsBreakdown(db, order);

  return {
    id: order.id,
    order_number: order.order_number,
    status: order.status,
    business_id: order.business_id,
    business_name: order.business_name,
    business_slug: order.business_slug,
    business_logo: order.business_logo,
    business_address: order.business_address || {},
    items_count: order.items_count,
    subtotal: Number(order.subtotal),
    delivery_fee: Number(order.delivery_fee),
    total: Number(order.total),
    earnings: earnings.total,
    earnings_breakdown: earnings,
    payment_method: order.payment_method,
    created_at: order.created_at,
    client_reputation: reputation
      ? { level: reputation.level, stars: reputation.level }
      : null,
    distance_to_store_km: distanceToStore === null ? null : round2(distanceToStore),
    distance_to_customer_km: distanceToCustomer === null ? null : round2(distanceToCustomer),
  };
}
