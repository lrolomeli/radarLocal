const DELIVERY_BLOCK_METERS = 100;
const DELIVERY_BLOCK_PRICE = 5;
const PESO_PER_PRODUCT = 1;
const PESO_PER_KG = 2;

export function computeDeliveryFee(distanceKm, items) {
  const distanceMeters = Number(distanceKm) * 1000;
  const distanceFee =
    Number.isFinite(distanceMeters) && distanceMeters > 0
      ? Math.ceil(distanceMeters / DELIVERY_BLOCK_METERS) * DELIVERY_BLOCK_PRICE
      : 0;

  const productFee = (items || []).reduce((sum, item) => {
    const quantity = Number(item.quantity) || 0;
    const rate = item.unit_key === "kg" ? PESO_PER_KG : PESO_PER_PRODUCT;
    return sum + rate * quantity;
  }, 0);

  return distanceFee + productFee;
}

export default { computeDeliveryFee };
