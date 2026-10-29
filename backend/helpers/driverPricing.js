import { haversine } from "./distance.js";
import { computeRiskFee, COMMISSION_MODES, normalizeCommissionMode } from "./pricing.js";
import { ValidationError } from "../src/errors/AppError.js";

const DEFAULT_PRICING = {
  service_radius_km: 0.5,
  delivery_block_meters: 250,
  delivery_block_price: 5,
  risk_fee_pct: 10,
};

const ALLOWED_FACTORS = [1, 1.5, 2];

const toNum = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
};

const round2 = (value) => Math.round(value * 100) / 100;

const normalizeDriverPricing = (source = {}) => {
  const blockMeters = toNum(source.delivery_block_meters);
  const riskFee = toNum(source.risk_fee_pct);
  return {
    service_radius_km:
      toNum(source.service_radius_km ?? source.radius_km) ?? DEFAULT_PRICING.service_radius_km,
    delivery_block_meters:
      blockMeters === null ? DEFAULT_PRICING.delivery_block_meters : Math.floor(blockMeters),
    delivery_block_price:
      toNum(source.delivery_block_price) ?? DEFAULT_PRICING.delivery_block_price,
    risk_fee_pct: riskFee ?? DEFAULT_PRICING.risk_fee_pct,
  };
};

function validateDriverPricing(source = {}) {
  const pricing = normalizeDriverPricing(source);
  if (pricing.service_radius_km <= 0 || pricing.service_radius_km > 999) {
    throw new ValidationError(
      "El radio de cobertura debe estar entre 0.1 y 999 km",
      "invalid_service_radius"
    );
  }
  if (pricing.delivery_block_meters < 1 || pricing.delivery_block_meters > 10000) {
    throw new ValidationError(
      "El bloque de distancia debe estar entre 1 y 10000 metros",
      "invalid_delivery_block_meters"
    );
  }
  if (pricing.delivery_block_price < 0 || pricing.delivery_block_price > 100000) {
    throw new ValidationError(
      "El precio por bloque debe estar entre 0 y 100000",
      "invalid_delivery_block_price"
    );
  }
  if (pricing.risk_fee_pct < 0 || pricing.risk_fee_pct > 100) {
    throw new ValidationError(
      "El porcentaje de servicio debe estar entre 0 y 100",
      "invalid_risk_fee_pct"
    );
  }
  return {
    ...pricing,
    service_radius_km: round2(pricing.service_radius_km),
    delivery_block_meters: Math.floor(pricing.delivery_block_meters),
    delivery_block_price: round2(pricing.delivery_block_price),
    risk_fee_pct: round2(pricing.risk_fee_pct),
  };
}

function computeDriverFee(driver, distanceKm) {
  const distance = Number(distanceKm);
  if (!Number.isFinite(distance) || distance <= 0) return 0;
  const pricing = normalizeDriverPricing(driver);
  const distanceMeters = distance * 1000;
  const blocks = Math.max(1, Math.ceil(distanceMeters / pricing.delivery_block_meters));
  return round2(blocks * pricing.delivery_block_price);
}

function computeDriverFeeBreakdown(driver, distanceKm, { subtotal = 0, mode } = {}) {
  const pricing = normalizeDriverPricing(driver);
  const commissionMode = normalizeCommissionMode(mode);
  const distanceFee = computeDriverFee(driver, distanceKm);
  const isDriverRisk = commissionMode === COMMISSION_MODES.DRIVER_RISK;
  const riskFee = isDriverRisk ? computeRiskFee(subtotal, pricing.risk_fee_pct) : 0;
  return {
    distance_fee: distanceFee,
    risk_fee: riskFee,
    risk_rate: isDriverRisk ? pricing.risk_fee_pct : null,
    total: round2(distanceFee + riskFee),
  };
}

function estimateDriverFeeBreakdown(distanceKm, { subtotal = 0, mode } = {}) {
  return computeDriverFeeBreakdown(DEFAULT_PRICING, distanceKm, { subtotal, mode });
}

function driverRouteDistances(driver, order) {
  const driverLat = toNum(driver?.base_latitude);
  const driverLng = toNum(driver?.base_longitude);
  const storeLat = toNum(order?.business_address?.latitude ?? order?.business_latitude);
  const storeLng = toNum(order?.business_address?.longitude ?? order?.business_longitude);
  const customerLat = toNum(order?.latitude);
  const customerLng = toNum(order?.longitude);
  if (
    driverLat === null ||
    driverLng === null ||
    storeLat === null ||
    storeLng === null ||
    customerLat === null ||
    customerLng === null
  ) {
    return null;
  }
  const baseToStore = haversine(driverLat, driverLng, storeLat, storeLng);
  const storeToCustomer = haversine(storeLat, storeLng, customerLat, customerLng);
  const baseToCustomer = haversine(driverLat, driverLng, customerLat, customerLng);
  return {
    base_to_store_km: round2(baseToStore),
    store_to_customer_km: round2(storeToCustomer),
    base_to_customer_km: round2(baseToCustomer),
    total_km: round2(baseToStore + storeToCustomer),
  };
}

function driverCoversOrder(driver, order) {
  const radius = toNum(driver?.service_radius_km);
  if (radius === null || radius <= 0) return false;
  const distances = driverRouteDistances(driver, order);
  if (!distances) return false;
  return (
    distances.base_to_store_km <= radius && distances.base_to_customer_km <= radius
  );
}

export {
  DEFAULT_PRICING,
  ALLOWED_FACTORS,
  normalizeDriverPricing,
  validateDriverPricing,
  computeDriverFee,
  computeDriverFeeBreakdown,
  estimateDriverFeeBreakdown,
  driverRouteDistances,
  driverCoversOrder,
};
export default {
  DEFAULT_PRICING,
  ALLOWED_FACTORS,
  normalizeDriverPricing,
  validateDriverPricing,
  computeDriverFee,
  computeDriverFeeBreakdown,
  estimateDriverFeeBreakdown,
  driverRouteDistances,
  driverCoversOrder,
};
