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
  return null;
};

export { SLUG_RE, RESERVED_SLUGS, cleanCategory, validateBusinessPayload };
export default { SLUG_RE, RESERVED_SLUGS, cleanCategory, validateBusinessPayload };
