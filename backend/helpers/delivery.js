const DELIVERY_BLOCK_METERS = 100;
const DELIVERY_BLOCK_PRICE = 5;

export function computeDeliveryFee(distanceKm) {
  const distanceMeters = Number(distanceKm) * 1000;
  if (!Number.isFinite(distanceMeters) || distanceMeters <= 0) return 0;
  return Math.ceil(distanceMeters / DELIVERY_BLOCK_METERS) * DELIVERY_BLOCK_PRICE;
}

export default { computeDeliveryFee };
