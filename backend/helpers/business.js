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

const cleanDeliveryTime = (value) => {
  const text = String(value ?? "").trim();
  return text ? text.slice(0, DELIVERY_TIME_ESTIMATE_MAX) : null;
};

const validateBusinessPayload = (body) => {
  const radius = parseFloat(String(body.delivery_max_distance_km ?? "0.5"));
  if (Number.isNaN(radius) || radius < 0 || radius > 999) {
    return "El rango de entrega debe ser un número entre 0 y 999 km";
  }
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
  delivery_max_distance_km: parseFloat(body.delivery_max_distance_km ?? 0.5),
  delivery_time_estimate: cleanDeliveryTime(body.delivery_time_estimate),
  ...overrides,
});

export {
  SLUG_RE,
  RESERVED_SLUGS,
  cleanCategory,
  cleanDeliveryTime,
  DELIVERY_TIME_ESTIMATE_MAX,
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
  validateBusinessPayload,
  validateNewBusiness,
  buildBusinessCreateData,
};
