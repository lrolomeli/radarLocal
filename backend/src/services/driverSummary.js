import { haversine } from "../../helpers/distance.js";
import { driverRouteDistances } from "../../helpers/driverPricing.js";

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

export async function earningsBreakdown(db, order, { deliveryFee, riskFee } = {}) {
  const fee = deliveryFee === undefined ? Number(order.delivery_fee) || 0 : Number(deliveryFee) || 0;
  const driverCommission =
    riskFee === undefined ? Number(order.risk_fee_amount) || 0 : Number(riskFee) || 0;
  const distanceFee = round2(Math.max(0, fee - driverCommission));
  return {
    distance_fee: distanceFee,
    driver_commission: driverCommission,
    service_amount: fee,
    risk_fee: driverCommission,
    delivery_fee: fee,
    total: fee,
  };
}

export async function toSummary(
  db,
  order,
  driver,
  reputation,
  { deliveryFeeOverride, riskFeeOverride, riskRateOverride } = {}
) {
  const route = driverRouteDistances(driver, order);
  const distanceToStore =
    route?.base_to_store_km ??
    (() => {
      const storeLat = toNum(order.business_address?.latitude);
      const storeLng = toNum(order.business_address?.longitude);
      const driverLat = toNum(driver?.base_latitude);
      const driverLng = toNum(driver?.base_longitude);
      if (driverLat === null || driverLng === null || storeLat === null || storeLng === null) {
        return null;
      }
      return haversine(driverLat, driverLng, storeLat, storeLng);
    })();
  const distanceToCustomer = route?.store_to_customer_km ?? null;
  const earnings = await earningsBreakdown(db, order, {
    deliveryFee: deliveryFeeOverride,
    riskFee: riskFeeOverride,
  });
  const deliveryFee = earnings.delivery_fee;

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
    delivery_fee: deliveryFee,
    service_amount: earnings.service_amount,
    commission_mode: order.commission_mode || "driver_risk",
    risk_fee_rate:
      riskRateOverride ?? (order.risk_fee_rate === null || order.risk_fee_rate === undefined
        ? null
        : Number(order.risk_fee_rate)),
    risk_fee_amount: earnings.risk_fee,
    driver_commission_rate:
      riskRateOverride ?? (order.risk_fee_rate === null || order.risk_fee_rate === undefined
        ? null
        : Number(order.risk_fee_rate)),
    driver_commission_amount: earnings.driver_commission,
    platform_fee_rate:
      order.platform_fee_rate === null || order.platform_fee_rate === undefined
        ? null
        : Number(order.platform_fee_rate),
    platform_fee_amount: Number(order.platform_fee_amount) || 0,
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
    route_distance_km: route?.total_km ?? null,
  };
}
