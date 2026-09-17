import { haversine } from "../../helpers/distance.js";
import { isWithinHours } from "./hoursService.js";
import businessRepo from "../repositories/businessRepository.js";

const toNum = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
};

const coordsOf = (address) => {
  const lat = toNum(address?.latitude);
  const lng = toNum(address?.longitude);
  return lat === null || lng === null ? null : { lat, lng };
};

function decorate(business, origin) {
  const coords = coordsOf(business.address);
  const distance =
    origin && coords ? haversine(origin.lat, origin.lng, coords.lat, coords.lng) : null;
  const maxDistance = Number(business.delivery_max_distance_km);
  return {
    lat: coords?.lat ?? null,
    lng: coords?.lng ?? null,
    distance_km: distance === null ? null : Math.round(distance * 100) / 100,
    in_range: distance === null ? null : distance <= maxDistance,
    is_open: isWithinHours(business.hours, business.timezone).open,
  };
}

async function listDirectory(db, { lat, lng, search, inRange } = {}) {
  const origin = lat !== undefined && lng !== undefined && lat !== null && lng !== null
    ? { lat: toNum(lat), lng: toNum(lng) }
    : null;
  const validOrigin = origin && origin.lat !== null && origin.lng !== null ? origin : null;

  const businesses = await businessRepo.findAll(db, { activeOnly: true });
  let rows = businesses.map((business) => ({
    id: business.id,
    slug: business.slug,
    name: business.name,
    description: business.description,
    category: business.category || null,
    logo: business.logo,
    banner: business.banner,
    address: {
      street: business.address?.street || "",
      ext_num: business.address?.ext_num || "",
      colonia: business.address?.colonia || "",
      city: business.address?.city || "",
      zip: business.address?.zip || "",
    },
    timezone: business.timezone,
    delivery_max_distance_km: Number(business.delivery_max_distance_km),
    products_count: business.products_count,
    ...decorate(business, validOrigin),
  }));

  if (search) {
    const term = String(search).trim().toLowerCase();
    rows = rows.filter((b) => b.name.toLowerCase().includes(term));
  }
  if (inRange && validOrigin) {
    rows = rows.filter((b) => b.in_range === true);
  }
  return rows.sort((a, b) => {
    if (a.is_open !== b.is_open) return a.is_open ? -1 : 1;
    if (a.distance_km !== null && b.distance_km !== null) return a.distance_km - b.distance_km;
    return a.name.localeCompare(b.name);
  });
}

async function listMapPins(db, { lat, lng, inRange } = {}) {
  const rows = await listDirectory(db, { lat, lng, inRange });
  return rows
    .filter((b) => b.lat !== null && b.lng !== null)
    .map((b) => ({
      id: b.id,
      slug: b.slug,
      name: b.name,
      logo: b.logo,
      lat: b.lat,
      lng: b.lng,
      is_open: b.is_open,
      in_range: b.in_range,
      distance_km: b.distance_km,
    }));
}

async function listFeatured(db, { limit = 12 } = {}) {
  const { rows } = await db(
    `SELECT p.id, p.name, p.description, p.price, p.unit_key, p.image,
            b.id AS business_id, b.slug AS business_slug, b.name AS business_name,
            b.logo AS business_logo, u.short_label AS unit_short, u.step AS unit_step,
            u.decimals AS unit_decimals
     FROM products p
     JOIN businesses b ON b.id = p.business_id
     LEFT JOIN unit_definitions u ON u.key = p.unit_key
     WHERE p.is_featured = true AND p.available = true AND b.active = true
     ORDER BY p.created_at DESC
     LIMIT $1`,
    [Math.min(Math.max(parseInt(limit, 10) || 12, 1), 50)]
  );
  return rows;
}

async function getStorefront(db, slug, { lat, lng } = {}) {
  const business = await businessRepo.findBySlug(db, slug, { activeOnly: true });
  if (!business) return null;

  const origin = toNum(lat) !== null && toNum(lng) !== null ? { lat: toNum(lat), lng: toNum(lng) } : null;

  const { rows: categories } = await db(
    "SELECT id, name FROM categories WHERE business_id = $1 ORDER BY name",
    [business.id]
  );
  const { rows: products } = await db(
    `SELECT p.id, p.category_id, p.name, p.description, p.sku, p.price, p.unit_key,
            p.image, p.images, p.available, p.is_featured,
            u.step AS unit_step, u.decimals AS unit_decimals, u.short_label AS unit_short
     FROM products p
     LEFT JOIN unit_definitions u ON u.key = p.unit_key
     WHERE p.business_id = $1 AND p.available = true
     ORDER BY p.is_featured DESC, p.name`,
    [business.id]
  );
  const { rows: units } = await db(
    "SELECT key, name, short_label, step, decimals FROM unit_definitions WHERE active = true ORDER BY sort_order, id"
  );

  return {
    business: {
      id: business.id,
      slug: business.slug,
      name: business.name,
      description: business.description,
      logo: business.logo,
      banner: business.banner,
      address: business.address || {},
      timezone: business.timezone,
      delivery_max_distance_km: Number(business.delivery_max_distance_km),
      ...decorate(business, origin),
    },
    categories,
    products,
    units,
  };
}

export { listDirectory, listMapPins, listFeatured, getStorefront };
export default { listDirectory, listMapPins, listFeatured, getStorefront };
