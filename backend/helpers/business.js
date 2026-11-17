import { normalizeHours } from "../src/services/hoursService.js";

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,49}$/;

const RESERVED_SLUGS = new Set([
  "auth", "api", "admin", "super", "cuenta", "driver", "repartidor",
  "mapa", "images", "health", "cp", "geocode", "events", "static", "www",
  "featured", "product-stacks", "negocios",
]);

const cleanCategory = (value) => {
  const category = String(value ?? "").trim();
  return category ? category.slice(0, 40) : null;
};

const DELIVERY_TIME_ESTIMATE_MAX = 120;
const DIRECT_DELIVERY_MODES = new Set(["fixed", "blocks"]);
const FULFILLMENT_MODES = new Set(["pickup", "delivery", "both", "menu_only"]);

const parseDirectNumber = (value, { min, max, integer = false }) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return null;
  if (integer && !Number.isInteger(parsed)) return null;
  return parsed;
};

const parseDirectSalesFields = (body) => {
  const fields = {};

  if (body.direct_sales_enabled !== undefined) {
    fields.direct_sales_enabled = body.direct_sales_enabled === true || body.direct_sales_enabled === "true";
  }

  if (body.direct_delivery_mode !== undefined) {
    const mode = String(body.direct_delivery_mode || "").trim();
    if (!DIRECT_DELIVERY_MODES.has(mode)) {
      return { error: "El modo de envío de la tienda debe ser fijo o por bloques" };
    }
    fields.direct_delivery_mode = mode;
  }

  const amounts = [
    ["direct_delivery_fixed_fee", "La tarifa fija de envío de la tienda debe estar entre 0 y 10000"],
    ["direct_delivery_block_price", "El precio del bloque de la tienda debe estar entre 0 y 10000"],
  ];
  for (const [key, message] of amounts) {
    if (body[key] === undefined) continue;
    const parsed = parseDirectNumber(body[key], { min: 0, max: 10000 });
    if (parsed === null) return { error: message };
    fields[key] = parsed;
  }

  if (body.direct_delivery_block_meters !== undefined) {
    const parsed = parseDirectNumber(body.direct_delivery_block_meters, {
      min: 1,
      max: 10000,
      integer: true,
    });
    if (parsed === null) {
      return { error: "El tamaño del bloque de la tienda debe ser un entero entre 1 y 10000" };
    }
    fields.direct_delivery_block_meters = parsed;
  }

  if (body.direct_delivery_max_distance_km !== undefined) {
    if (body.direct_delivery_max_distance_km === null || body.direct_delivery_max_distance_km === "") {
      fields.direct_delivery_max_distance_km = null;
    } else {
      const parsed = parseDirectNumber(body.direct_delivery_max_distance_km, { min: 0, max: 999 });
      if (parsed === null) {
        return { error: "El rango de entrega de la tienda debe ser un número entre 0 y 999 km" };
      }
      fields.direct_delivery_max_distance_km = parsed;
    }
  }

  if (body.direct_delivery_time_estimate !== undefined) {
    if (body.direct_delivery_time_estimate !== null && typeof body.direct_delivery_time_estimate !== "string") {
      return { error: "Tiempo de entrega de la tienda inválido" };
    }
    const text = String(body.direct_delivery_time_estimate ?? "").trim();
    if (text.length > DELIVERY_TIME_ESTIMATE_MAX) {
      return { error: `El tiempo de entrega de la tienda no puede exceder ${DELIVERY_TIME_ESTIMATE_MAX} caracteres` };
    }
    fields.direct_delivery_time_estimate = text || null;
  }

  return { fields };
};

const parseFulfillmentFields = (body) => {
  const fields = {};

  if (body.fulfillment_mode !== undefined) {
    const mode = String(body.fulfillment_mode || "").trim();
    if (!FULFILLMENT_MODES.has(mode)) {
      return { fields, error: "El modo de venta debe ser pickup, delivery, both o menu_only" };
    }
    fields.fulfillment_mode = mode;
    fields.pickup_enabled = mode === "pickup" || mode === "both";
    fields.delivery_enabled = mode === "delivery" || mode === "both";
  }

  if (body.delivery_enabled !== undefined) {
    fields.delivery_enabled = body.delivery_enabled === true || body.delivery_enabled === "true";
  }
  if (body.pickup_enabled !== undefined) {
    fields.pickup_enabled = body.pickup_enabled === true || body.pickup_enabled === "true";
  }

  if (body.delivery_fee !== undefined) {
    const fee = Number(body.delivery_fee);
    if (!Number.isFinite(fee) || fee < 0 || fee > 10000) {
      return { fields, error: "El costo de envío debe estar entre 0 y 10000" };
    }
    fields.delivery_fee = Math.round(fee * 100) / 100;
  }

  if (body.delivery_min_order !== undefined) {
    const minOrder = Number(body.delivery_min_order);
    if (!Number.isFinite(minOrder) || minOrder < 0 || minOrder > 100000) {
      return { fields, error: "El pedido mínimo para domicilio debe estar entre 0 y 100000" };
    }
    fields.delivery_min_order = Math.round(minOrder * 100) / 100;
  }

  if (body.delivery_notes !== undefined) {
    fields.delivery_notes = String(body.delivery_notes || "").slice(0, 300);
  }

  return { fields };
};

const cleanDeliveryTime = (value) => {
  const text = String(value ?? "").trim();
  return text ? text.slice(0, DELIVERY_TIME_ESTIMATE_MAX) : null;
};

const validateBusinessPayload = (body) => {
  if (body.hours !== undefined && (typeof body.hours !== "object" || body.hours === null)) {
    return "Horario inválido";
  }
  if (body.address !== undefined && (typeof body.address !== "object" || body.address === null)) {
    return "Dirección inválida";
  }
  if (body.category !== undefined && body.category !== null && typeof body.category !== "string") {
    return "Categoría inválida";
  }
  if (
    body.delivery_time_estimate !== undefined &&
    body.delivery_time_estimate !== null &&
    typeof body.delivery_time_estimate !== "string"
  ) {
    return "Tiempo de entrega inválido";
  }
  if (
    typeof body.delivery_time_estimate === "string" &&
    body.delivery_time_estimate.trim().length > DELIVERY_TIME_ESTIMATE_MAX
  ) {
    return `El tiempo de entrega no puede exceder ${DELIVERY_TIME_ESTIMATE_MAX} caracteres`;
  }
  const direct = parseDirectSalesFields(body);
  if (direct.error) return direct.error;
  const fulfillment = parseFulfillmentFields(body);
  if (fulfillment.error) return fulfillment.error;
  return null;
};

const validateNewBusiness = (body) => {
  const name = String(body.name || "").trim();
  if (!name) return "El nombre es requerido";
  if (name.length > 150) return "El nombre es muy largo";
  const slug = String(body.slug || "").toLowerCase().trim();
  if (!SLUG_RE.test(slug)) return "El slug solo puede tener minúsculas, números y guiones";
  if (RESERVED_SLUGS.has(slug)) return "Este slug no está disponible";
  if (!cleanCategory(body.category)) return "La categoría es requerida";
  const address = body.address;
  if (!address || typeof address !== "object") return "El domicilio es requerido";
  if (!["street", "ext_num", "colonia", "city", "zip"].every((key) => String(address[key] || "").trim())) {
    return "Completa el domicilio del negocio";
  }
  if (
    address.latitude === null ||
    address.latitude === undefined ||
    address.latitude === "" ||
    address.longitude === null ||
    address.longitude === undefined ||
    address.longitude === "" ||
    !Number.isFinite(Number(address.latitude)) ||
    !Number.isFinite(Number(address.longitude))
  ) {
    return "Selecciona la ubicación del negocio en el mapa";
  }
  if (String(body.description || "").length > 1000) {
    return "La descripción no puede exceder 1000 caracteres";
  }
  return validateBusinessPayload(body);
};

const buildBusinessCreateData = (body, overrides = {}) => ({
  slug: String(body.slug).toLowerCase().trim(),
  name: String(body.name).trim(),
  description: body.description || "",
  category: cleanCategory(body.category),
  address: body.address || {},
  hours: normalizeHours(body.hours),
  timezone: body.timezone || "America/Mexico_City",
  delivery_time_estimate: cleanDeliveryTime(body.delivery_time_estimate),
  ...parseDirectSalesFields(body).fields,
  ...parseFulfillmentFields(body).fields,
  ...overrides,
});

export {
  SLUG_RE,
  RESERVED_SLUGS,
  cleanCategory,
  cleanDeliveryTime,
  DELIVERY_TIME_ESTIMATE_MAX,
  DIRECT_DELIVERY_MODES,
  FULFILLMENT_MODES,
  parseDirectSalesFields,
  parseFulfillmentFields,
  validateBusinessPayload,
  validateNewBusiness,
  buildBusinessCreateData,
};
export default {
  SLUG_RE,
  RESERVED_SLUGS,
  cleanCategory,
  cleanDeliveryTime,
  DELIVERY_TIME_ESTIMATE_MAX,
  DIRECT_DELIVERY_MODES,
  FULFILLMENT_MODES,
  parseDirectSalesFields,
  parseFulfillmentFields,
  validateBusinessPayload,
  validateNewBusiness,
  buildBusinessCreateData,
};
