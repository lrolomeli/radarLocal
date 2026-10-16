const DEFAULT_DELIVERY_BLOCK_METERS = 100;
const DEFAULT_DELIVERY_BLOCK_PRICE = 4;

export function computeDeliveryFee(
  distanceKm,
  {
    blockMeters = DEFAULT_DELIVERY_BLOCK_METERS,
    blockPrice = DEFAULT_DELIVERY_BLOCK_PRICE,
  } = {}
) {
  const meters = Number(blockMeters);
  const price = Number(blockPrice);
  if (!Number.isFinite(meters) || meters <= 0) return 0;

  const distanceMeters = Number(distanceKm) * 1000;
  if (!Number.isFinite(distanceMeters) || distanceMeters <= 0) return 0;

  return Math.ceil(distanceMeters / meters) * price;
}

export { DEFAULT_DELIVERY_BLOCK_METERS, DEFAULT_DELIVERY_BLOCK_PRICE };
export default { computeDeliveryFee, DEFAULT_DELIVERY_BLOCK_METERS, DEFAULT_DELIVERY_BLOCK_PRICE };
