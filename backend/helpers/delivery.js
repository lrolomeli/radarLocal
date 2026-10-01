export function computeDeliveryFee(distanceKm, items, config = {}) {
  const metersPerPeso = config.metersPerPeso ?? 25;
  const pesoPerProduct = config.pesoPerProduct ?? 1;
  const pesoPerKg = config.pesoPerKg ?? 2;

  const distanceMeters = Number(distanceKm) * 1000;
  const distanceFee =
    Number.isFinite(distanceMeters) && distanceMeters > 0
      ? Math.ceil(distanceMeters / metersPerPeso)
      : 0;

  const productFee = (items || []).reduce((sum, item) => {
    const quantity = Number(item.quantity) || 0;
    const rate = item.unit_key === "kg" ? pesoPerKg : pesoPerProduct;
    return sum + rate * quantity;
  }, 0);

  return distanceFee + productFee;
}

export default { computeDeliveryFee };
