import { haversine } from "../../helpers/distance.js";
import { isWithinHours } from "./hoursService.js";
import { ForbiddenError, NotFoundError, ValidationError } from "../errors/AppError.js";
import businessRepo from "../repositories/businessRepository.js";
import addressRepo from "../repositories/addressRepository.js";
import settingsRepo from "../repositories/settingsRepository.js";
import orderRepo from "../repositories/orderRepository.js";

const OUT_OF_RANGE_MESSAGE =
  "No es posible agregar productos de este comercio por la distancia de entrega. Puedes seleccionar productos de otro negocio. Estamos trabajando para expandir nuestro servicio.";

const toNum = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
};

function computeDeliveryFee(itemsCount, { baseFee, itemsStep }) {
  if (!itemsCount || itemsCount <= 0) return 0;
  return baseFee * Math.max(1, Math.ceil(itemsCount / itemsStep));
}

async function validateAndPrice(db, user, payload) {
  const businessId = parseInt(payload.business_id, 10);
  if (!businessId) throw new ValidationError("El negocio es requerido", "business_required");

  const items = Array.isArray(payload.items) ? payload.items : [];
  if (!items.length) throw new ValidationError("El carrito está vacío", "empty_cart");

  const business = await businessRepo.findById(db, businessId);
  if (!business || !business.active) throw new NotFoundError("Negocio no encontrado");

  const addressId = parseInt(payload.address_id, 10);
  const address = addressId
    ? await addressRepo.findByIdAndUserId(db, addressId, user.uid)
    : await addressRepo.findActiveByUserId(db, user.uid);
  if (!address) throw new ValidationError("La dirección de entrega no es válida", "address_invalid");

  const hours = isWithinHours(business.hours, business.timezone);
  if (!hours.open) {
    throw new ForbiddenError("El negocio está cerrado en este momento", "outside_hours");
  }

  const addressLat = toNum(address.latitude);
  const addressLng = toNum(address.longitude);
  const businessLat = toNum(business.address?.latitude);
  const businessLng = toNum(business.address?.longitude);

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

  const distanceKm = haversine(addressLat, addressLng, businessLat, businessLng);
  const maxDistance = Number(business.delivery_max_distance_km);
  if (distanceKm > maxDistance) {
    throw new ForbiddenError(OUT_OF_RANGE_MESSAGE, "delivery_out_of_range");
  }

  const ids = [...new Set(items.map((item) => parseInt(item.product_id, 10)).filter(Boolean))];
  if (!ids.length) throw new ValidationError("Los productos son inválidos", "invalid_items");

  const { rows: products } = await db(
    `SELECT id, name, price, unit_key, available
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
    if (!product.available) {
      throw new ValidationError(`"${product.name}" ya no está disponible`, "product_unavailable");
    }
    const quantity = Number(item.quantity);
    if (!quantity || Number.isNaN(quantity) || quantity <= 0) {
      throw new ValidationError(`Cantidad inválida para "${product.name}"`, "invalid_quantity");
    }
    const price = Number(product.price);
    const lineSubtotal = Math.round(price * quantity * 100) / 100;
    subtotal += lineSubtotal;
    rawCount += quantity;
    priced.push({
      product_id: product.id,
      name: product.name,
      unit_key: product.unit_key,
      quantity,
      price,
      subtotal: lineSubtotal,
      note: item.note ? String(item.note).slice(0, 300) : null,
    });
  }

  subtotal = Math.round(subtotal * 100) / 100;
  const itemsCount = Math.ceil(rawCount);
  const feeConfig = await settingsRepo.getFeeConfig(db);
  const deliveryFee = Math.round(computeDeliveryFee(itemsCount, feeConfig) * 100) / 100;
  const total = Math.round((subtotal + deliveryFee) * 100) / 100;

  return {
    business,
    address,
    items: priced,
    itemsCount,
    subtotal,
    deliveryFee,
    total,
    distanceKm: Math.round(distanceKm * 100) / 100,
  };
}

async function quote(db, user, payload) {
  const result = await validateAndPrice(db, user, payload);
  return {
    business: {
      id: result.business.id,
      slug: result.business.slug,
      name: result.business.name,
      logo: result.business.logo,
    },
    address_id: result.address.id,
    distance_km: result.distanceKm,
    items_count: result.itemsCount,
    subtotal: result.subtotal,
    delivery_fee: result.deliveryFee,
    total: result.total,
    items: result.items,
  };
}

async function create(db, tx, user, payload) {
  const result = await validateAndPrice(db, user, payload);
  const paymentMethod = "cash";

  const order = await tx(async (q) => {
    const created = await orderRepo.createOrder(q, {
      user_id: user.uid,
      business_id: result.business.id,
      address_id: result.address.id,
      items_count: result.itemsCount,
      subtotal: result.subtotal,
      delivery_fee: result.deliveryFee,
      total: result.total,
      payment_method: paymentMethod,
    });
    const items = await orderRepo.insertItems(q, created.id, result.items);
    return { ...created, items };
  });

  return {
    order,
    business: {
      id: result.business.id,
      slug: result.business.slug,
      name: result.business.name,
      logo: result.business.logo,
    },
  };
}

export { computeDeliveryFee, quote, create, validateAndPrice, OUT_OF_RANGE_MESSAGE };
export default { computeDeliveryFee, quote, create, validateAndPrice, OUT_OF_RANGE_MESSAGE };
