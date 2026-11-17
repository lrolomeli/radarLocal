import { haversine } from "../../helpers/distance.js";
import { estimateDriverFeeBreakdown } from "../../helpers/driverPricing.js";
import { isWithinHours } from "./hoursService.js";
import { assertWithinReputationLimit, getReputation } from "./orderReputation.js";
import { resolveDiscount } from "./discountService.js";
import {
  DELIVERY,
  isDeliveryChannel,
  isPickupChannel,
  isSelfFulfilledChannel,
  isStoreChannel,
  resolveFulfillmentChannel,
  maxDistanceForChannel,
  resolveChannelPricing,
} from "./storeFulfillmentService.js";
import { ForbiddenError, NotFoundError, ValidationError } from "../errors/AppError.js";
import businessRepo from "../repositories/businessRepository.js";
import addressRepo from "../repositories/addressRepository.js";
import settingsRepo from "../repositories/settingsRepository.js";
import driverAvailabilityService from "./driverAvailabilityService.js";

const OUT_OF_RANGE_MESSAGE = "Tu ubicación supera la distancia de reparto del negocio";

const toNum = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
};

async function loadBusinessForCheckout(db, businessId) {
  const business = await businessRepo.findById(db, businessId);
  if (!business || !business.active) throw new NotFoundError("Negocio no encontrado");
  if (business.commission_blocked) {
    throw new ForbiddenError(
      "El negocio tiene una comisión pendiente de pago",
      "business_commission_blocked"
    );
  }
  if (business.orders_paused) {
    throw new ForbiddenError(
      "El negocio no está aceptando pedidos por ahora. Pronto estaremos de vuelta.",
      "orders_paused"
    );
  }
  return business;
}

function assertChannelAllowed(business, { existingOrder, fulfillmentChannel }) {
  const pickup = isPickupChannel(fulfillmentChannel);
  const delivery = isDeliveryChannel(fulfillmentChannel);
  const selfFulfilled = isSelfFulfilledChannel(fulfillmentChannel);
  const mode = business.fulfillment_mode || (business.delivery_enabled ? "both" : "pickup");

  if (!existingOrder && mode === "menu_only") {
    throw new ForbiddenError(
      "Este negocio solo muestra su menú; no acepta pedidos por ahora",
      "orders_disabled"
    );
  }
  if (!existingOrder && delivery && !["delivery", "both"].includes(mode)) {
    throw new ForbiddenError(
      "Este negocio no tiene habilitado el envío a domicilio",
      "delivery_disabled"
    );
  }
  if (
    !existingOrder &&
    pickup &&
    business.pickup_enabled !== true &&
    !["pickup", "both"].includes(mode)
  ) {
    throw new ForbiddenError(
      "Este negocio no tiene habilitado recoger en tienda",
      "pickup_disabled"
    );
  }
  if (!existingOrder && isStoreChannel(fulfillmentChannel)) {
    throw new ForbiddenError(
      "La entrega directa de la tienda ya no está disponible",
      "store_channel_retired"
    );
  }
  if (!existingOrder && fulfillmentChannel === "aytencargo" && business.delivery_enabled !== true) {
    throw new ForbiddenError(
      "Este negocio no tiene habilitado el envío a domicilio",
      "delivery_disabled"
    );
  }

  return { pickup, delivery, selfFulfilled };
}

async function resolveDeliveryContext(db, user, payload, { business, pickup, fulfillmentChannel }) {
  let address = null;
  let distanceKm = 0;

  if (!pickup) {
    const addressId = parseInt(payload.address_id, 10);
    address = addressId
      ? await addressRepo.findByIdAndUserId(db, addressId, user.uid)
      : await addressRepo.findActiveByUserId(db, user.uid);
    if (!address) {
      throw new ValidationError("La dirección de entrega no es válida", "address_invalid");
    }
  }

  const hours = isWithinHours(business.hours, business.timezone);
  if (!hours.open) {
    throw new ForbiddenError("El negocio está cerrado en este momento", "outside_hours");
  }

  if (pickup) return { address, distanceKm };

  const addressLat = toNum(address.latitude);
  const addressLng = toNum(address.longitude);
  const businessLat = toNum(business.address?.latitude);
  const businessLng = toNum(business.address?.longitude);

  if (isDeliveryChannel(fulfillmentChannel)) {
    // El negocio entrega por su cuenta: la dirección es suficiente y la
    // distancia solo se calcula si ambas partes tienen coordenadas.
    if (
      addressLat !== null &&
      addressLng !== null &&
      businessLat !== null &&
      businessLng !== null
    ) {
      distanceKm = haversine(addressLat, addressLng, businessLat, businessLng);
    }
    return { address, distanceKm };
  }

  if (addressLat === null || addressLng === null) {
    throw new ValidationError(
      "Tu dirección no tiene ubicación en el mapa. Edítala y marca el pin.",
      "address_without_location"
    );
  }
  if (businessLat === null || businessLng === null) {
    throw new ForbiddenError(
      "Este negocio todavía no tiene ubicación configurada",
      "business_without_location"
    );
  }

  distanceKm = haversine(addressLat, addressLng, businessLat, businessLng);
  const maxDistance = maxDistanceForChannel(business, fulfillmentChannel);
  if (Number.isFinite(maxDistance) && distanceKm > maxDistance) {
    throw new ForbiddenError(OUT_OF_RANGE_MESSAGE, "delivery_out_of_range");
  }

  return { address, distanceKm };
}

function priceItem(product, item) {
  if (!product.available) {
    throw new ValidationError(`"${product.name}" ya no está disponible`, "product_unavailable");
  }
  const quantity = Number(item.quantity);
  if (!quantity || Number.isNaN(quantity) || quantity <= 0) {
    throw new ValidationError(`Cantidad inválida para "${product.name}"`, "invalid_quantity");
  }
  const stockTracked = product.stock !== null && product.stock !== undefined;
  if (stockTracked && quantity > Number(product.stock)) {
    throw new ValidationError(
      `"${product.name}" no tiene suficiente existencia`,
      "insufficient_stock"
    );
  }
  const price = Number(product.price);
  const lineSubtotal = Math.round(price * quantity * 100) / 100;
  return {
    quantity,
    lineSubtotal,
    line: {
      product_id: product.id,
      name: product.name,
      unit_key: product.unit_key,
      quantity,
      price,
      subtotal: lineSubtotal,
      note: item.note ? String(item.note).slice(0, 300) : null,
      variant_label: item.variant_label ? String(item.variant_label).slice(0, 160) : null,
      stock_tracked: stockTracked,
    },
  };
}

async function priceOrderItems(db, businessId, items) {
  const ids = [...new Set(items.map((item) => parseInt(item.product_id, 10)).filter(Boolean))];
  if (!ids.length) throw new ValidationError("Los productos son inválidos", "invalid_items");

  const { rows: products } = await db(
    `SELECT id, name, price, unit_key, available, stock
     FROM products
     WHERE business_id = $1 AND id = ANY($2::int[])`,
    [businessId, ids]
  );
  const byId = new Map(products.map((p) => [p.id, p]));

  const priced = [];
  let subtotal = 0;
  let rawCount = 0;

  for (const item of items) {
    const productId = parseInt(item.product_id, 10);
    const product = byId.get(productId);
    if (!product) {
      throw new ValidationError("Uno de los productos ya no está disponible", "product_unavailable");
    }
    const line = priceItem(product, item);
    subtotal += line.lineSubtotal;
    rawCount += line.quantity;
    priced.push(line.line);
  }

  return {
    priced,
    subtotal: Math.round(subtotal * 100) / 100,
    itemsCount: Math.ceil(rawCount),
  };
}

async function resolveOrderFees(db, context) {
  const {
    business,
    address,
    subtotal,
    distanceKm,
    payload,
    selfFulfilled,
    fulfillmentChannel,
  } = context;

  const requestedDriverId = payload.driver_id ? String(payload.driver_id) : null;
  const autoAssign = !selfFulfilled && !requestedDriverId && payload.auto_assign === true;
  // La plataforma ya no cobra comisión por pedido.
  const platformFeeRate = 0;
  const platformFeeAmount = 0;

  let deliveryFee = 0;
  let deliveryFeeEstimated = false;
  let riskFeeRate = null;
  let riskFeeAmount = 0;
  let selectedDriver = null;

  if (selfFulfilled) {
    ({ deliveryFee } = await resolveChannelPricing(
      db,
      business,
      fulfillmentChannel,
      distanceKm
    ));
  } else if (requestedDriverId) {
    const resolved = await driverAvailabilityService.resolveDriverForCheckout(
      db,
      requestedDriverId,
      { business, address, subtotal }
    );
    selectedDriver = resolved.driver;
    deliveryFee = resolved.deliveryFee;
    riskFeeRate = resolved.feeBreakdown.risk_rate;
    riskFeeAmount = resolved.feeBreakdown.risk_fee;
  }

  if (!selfFulfilled && !requestedDriverId && autoAssign) {
    const estimate = estimateDriverFeeBreakdown(distanceKm, { subtotal });
    deliveryFee = estimate.total;
    deliveryFeeEstimated = true;
    riskFeeRate = estimate.risk_rate;
    riskFeeAmount = estimate.risk_fee;
  }

  const serviceAmount = Math.round(deliveryFee * 100) / 100;
  const fulfillerType = selfFulfilled ? "business" : "driver";
  const fulfillerId = selfFulfilled
    ? String(business.id)
    : selectedDriver?.user_id
    ? String(selectedDriver.user_id)
    : null;

  return {
    commissionRate: platformFeeRate,
    commissionAmount: platformFeeAmount,
    deliveryFee,
    deliveryFeeEstimated,
    riskFeeRate,
    riskFeeAmount,
    selectedDriver,
    serviceAmount,
    platformFeeRate,
    platformFeeAmount,
    platformFeeGraceDays: 0,
    fulfillerType,
    fulfillerId,
    requestedDriverId,
    autoAssign,
  };
}

async function validateAndPrice(db, user, payload, { excludeOrderId = null, existingOrder = null } = {}) {
  const businessId = parseInt(payload.business_id, 10);
  if (!businessId) throw new ValidationError("El negocio es requerido", "business_required");

  const items = Array.isArray(payload.items) ? payload.items : [];
  if (!items.length) throw new ValidationError("El carrito está vacío", "empty_cart");

  const business = await loadBusinessForCheckout(db, businessId);
  const fulfillmentChannel = resolveFulfillmentChannel(
    payload.fulfillment_channel,
    existingOrder,
    business
  );
  const { pickup, selfFulfilled } = assertChannelAllowed(business, {
    existingOrder,
    fulfillmentChannel,
  });
  const { address, distanceKm } = await resolveDeliveryContext(db, user, payload, {
    business,
    pickup,
    fulfillmentChannel,
  });
  const { priced, subtotal, itemsCount } = await priceOrderItems(db, businessId, items);

  if (fulfillmentChannel === DELIVERY) {
    const minOrder = Number(business.delivery_min_order) || 0;
    if (minOrder > 0 && subtotal < minOrder) {
      throw new ValidationError(
        `El pedido mínimo para domicilio es ${minOrder}`,
        "delivery_min_order"
      );
    }
  }

  const maxItems = await settingsRepo.getOrderMaxItems(db);
  if (itemsCount > maxItems) {
    throw new ValidationError(
      `Puedes pedir hasta ${maxItems} artículos por pedido`,
      "too_many_items"
    );
  }

  const fees = await resolveOrderFees(db, {
    business,
    address,
    subtotal,
    distanceKm,
    payload,
    existingOrder,
    selfFulfilled,
    fulfillmentChannel,
  });

  const discount = await resolveDiscount(db, user, {
    businessId,
    commissionAmount: fees.platformFeeAmount,
    deliveryFee: fees.deliveryFee,
    payload,
    excludeOrderId,
    existingOrder,
  });

  const total =
    Math.round(
      (subtotal + fees.serviceAmount + fees.platformFeeAmount - discount.discountAmount) * 100
    ) / 100;
  const reputationAmount = subtotal;
  const reputation = business.reputation_exempt
    ? await getReputation(db, user.uid, { excludeOrderId })
    : await assertWithinReputationLimit(db, user.uid, reputationAmount, { excludeOrderId });

  return {
    business,
    address,
    items: priced,
    itemsCount,
    subtotal,
    deliveryFee: fees.deliveryFee,
    deliveryFeeEstimated: fees.deliveryFeeEstimated,
    serviceAmount: fees.serviceAmount,
    total,
    commissionAmount: fees.platformFeeAmount,
    commissionRate: fees.platformFeeRate,
    commissionMode: "driver_risk",
    riskFeeRate: fees.riskFeeRate,
    riskFeeAmount: fees.riskFeeAmount,
    platformFeeRate: fees.platformFeeRate,
    platformFeeAmount: fees.platformFeeAmount,
    platformFeeGraceDays: fees.platformFeeGraceDays,
    fulfillerType: fees.fulfillerType,
    fulfillerId: fees.fulfillerId,
    businessCommissionRate: null,
    businessCommissionAmount: 0,
    businessCommissionGraceDays: null,
    fulfillmentChannel,
    requestedDriverId: fees.requestedDriverId,
    autoAssign: fees.autoAssign,
    selectedDriver: fees.selectedDriver,
    discountKind: discount.discountKind,
    discountAmount: discount.discountAmount,
    couponRedemptionId: discount.couponRedemptionId,
    availableCoupons: discount.availableCoupons,
    reputationAmount,
    distanceKm: Math.round(distanceKm * 100) / 100,
    reputation,
  };
}

async function listAvailableDrivers(db, user, payload = {}) {
  const businessId = parseInt(payload.business_id, 10);
  if (!businessId) throw new ValidationError("El negocio es requerido", "business_required");
  const business = await businessRepo.findById(db, businessId);
  if (!business || !business.active) throw new NotFoundError("Negocio no encontrado");

  const addressId = parseInt(payload.address_id, 10);
  const address = addressId
    ? await addressRepo.findByIdAndUserId(db, addressId, user.uid)
    : await addressRepo.findActiveByUserId(db, user.uid);
  if (!address) throw new ValidationError("La dirección de entrega no es válida", "address_invalid");
  if (toNum(address.latitude) === null || toNum(address.longitude) === null) {
    throw new ValidationError(
      "Tu dirección no tiene ubicación en el mapa. Edítala y marca el pin.",
      "address_without_location"
    );
  }
  return driverAvailabilityService.availableDrivers(db, {
    business,
    address,
    subtotal: Number(payload.subtotal) || 0,
  });
}

export { validateAndPrice, listAvailableDrivers, OUT_OF_RANGE_MESSAGE };
export default { validateAndPrice, listAvailableDrivers, OUT_OF_RANGE_MESSAGE };
