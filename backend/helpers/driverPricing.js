import { haversine } from "./distance.js";
import { ValidationError } from "../src/errors/AppError.js";

const DEFAULT_PRICING = {
  service_radius_km: 0.5,
  delivery_base_fee: 5,
  delivery_price_per_km: 20,
  delivery_distance_factor: 2,
  delivery_min_fee: 10,
  delivery_max_fee: null,
};

const ALLOWED_FACTORS = [1, 1.5, 2];

const toNum = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
};

const round2 = (value) => Math.round(value * 100) / 100;

const normalizeDriverPricing = (source = {}) => ({
  service_radius_km: toNum(source.service_radius_km ?? source.radius_km) ?? DEFAULT_PRICING.service_radius_km,
  delivery_base_fee:
    toNum(source.delivery_base_fee) ?? DEFAULT_PRICING.delivery_base_fee,
  delivery_price_per_km:
    toNum(source.delivery_price_per_km) ?? DEFAULT_PRICING.delivery_price_per_km,
  delivery_distance_factor:
    toNum(source.delivery_distance_factor) ?? DEFAULT_PRICING.delivery_distance_factor,
  delivery_min_fee: toNum(source.delivery_min_fee) ?? DEFAULT_PRICING.delivery_min_fee,
  delivery_max_fee: toNum(source.delivery_max_fee),
});

function validateDriverPricing(source = {}) {
  const pricing = normalizeDriverPricing(source);
  if (pricing.service_radius_km <= 0 || pricing.service_radius_km > 999) {
    throw new ValidationError(
      "El radio de cobertura debe estar entre 0.1 y 999 km",
      "invalid_service_radius"
    );
  }
  const amounts = [
    ["delivery_base_fee", "La tarifa base"],
    ["delivery_price_per_km", "El precio por km"],
    ["delivery_min_fee", "La tarifa mínima"],
  ];
  for (const [key, label] of amounts) {
    if (pricing[key] < 0 || pricing[key] > 100000) {
      throw new ValidationError(`${label} debe estar entre 0 y 100000`, `invalid_${key}`);
    }
  }
  if (
    pricing.delivery_max_fee !== null &&
    (pricing.delivery_max_fee < 0 || pricing.delivery_max_fee > 100000)
  ) {
    throw new ValidationError(
      "La tarifa máxima debe estar entre 0 y 100000",
      "invalid_delivery_max_fee"
    );
  }
  if (!ALLOWED_FACTORS.includes(pricing.delivery_distance_factor)) {
    throw new ValidationError(
      "El factor de distancia debe ser 1, 1.5 o 2",
      "invalid_delivery_distance_factor"
    );
  }
  if (
    pricing.delivery_max_fee !== null &&
    pricing.delivery_max_fee < pricing.delivery_min_fee
  ) {
    throw new ValidationError(
      "La tarifa máxima no puede ser menor que la mínima",
      "invalid_delivery_fee_range"
    );
  }
  return {
    ...pricing,
    service_radius_km: round2(pricing.service_radius_km),
    delivery_distance_factor: Number(pricing.delivery_distance_factor),
  };
}

function computeDriverFee(driver, distanceKm) {
  const distance = Number(distanceKm);
  if (!Number.isFinite(distance) || distance < 0) return 0;
  const pricing = normalizeDriverPricing(driver);
  const raw =
    pricing.delivery_base_fee +
    pricing.delivery_price_per_km * distance ** pricing.delivery_distance_factor;
  const withMin = Math.max(raw, pricing.delivery_min_fee);
  const withMax =
    pricing.delivery_max_fee === null ? withMin : Math.min(withMin, pricing.delivery_max_fee);
  return round2(withMax);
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
  driverRouteDistances,
  driverCoversOrder,
};
export default {
  DEFAULT_PRICING,
  ALLOWED_FACTORS,
  normalizeDriverPricing,
  validateDriverPricing,
  computeDriverFee,
  driverRouteDistances,
  driverCoversOrder,
};
