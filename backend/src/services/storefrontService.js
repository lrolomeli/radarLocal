import { haversine } from "../../helpers/distance.js";
import { roundCoord } from "../../helpers/places.js";
import { isWithinHours, normalizeHours } from "./hoursService.js";
import businessRepo from "../repositories/businessRepository.js";
import productRepo from "../repositories/productRepository.js";
import { effectiveDirectSales, effectivePickup } from "./storeFulfillmentService.js";

const toPrice = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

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

const normalizeSearch = (value) =>
  String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const businessMatches = (business, term) => {
  const category = normalizeSearch(business.category);
  const spacedCategory = category.replace(/-/g, " ");
  const looseTerm = term.replace(/\s+y\s+/g, " ").trim();
  const categoryMatches =
    category.includes(term) ||
    spacedCategory.includes(term) ||
    (looseTerm.length > 0 && spacedCategory.includes(looseTerm));
  const textMatches = [normalizeSearch(business.name), normalizeSearch(business.description)].some(
    (value) => value.includes(term)
  );
  return textMatches || categoryMatches;
};

function decorate(business, origin) {
  const coords = coordsOf(business.address);
  const distance =
    origin && coords ? haversine(origin.lat, origin.lng, coords.lat, coords.lng) : null;
  const ordersPaused = business.orders_paused === true;
  const fulfillmentMode = business.fulfillment_mode || "pickup";
  const exactLocation = business.address_public !== false;
  return {
    lat:
      !exactLocation && coords?.lat !== null && coords?.lat !== undefined
        ? roundCoord(coords.lat, 3)
        : coords?.lat ?? null,
    lng:
      !exactLocation && coords?.lng !== null && coords?.lng !== undefined
        ? roundCoord(coords.lng, 3)
        : coords?.lng ?? null,
    distance_km: distance === null ? null : Math.round(distance * 100) / 100,
    is_open: !ordersPaused && isWithinHours(business.hours, business.timezone).open,
    orders_paused: ordersPaused,
    fulfillment_mode: fulfillmentMode,
    orders_enabled: fulfillmentMode !== "menu_only",
    delivery_fee: Number(business.delivery_fee) || 0,
    address_public: exactLocation,
    profile_status: business.profile_status || "active",
  };
}

async function listDirectory(db, { lat, lng, search, home = false } = {}) {
  const origin = lat !== undefined && lng !== undefined && lat !== null && lng !== null
    ? { lat: toNum(lat), lng: toNum(lng) }
    : null;
  const validOrigin = origin && origin.lat !== null && origin.lng !== null ? origin : null;

  const businesses = await businessRepo.findAll(db, { activeOnly: true });
  const source = businesses.filter(
    (business) => business.profile_status !== "pending_confirmation"
  );
  const visible = home ? source.filter((business) => business.home_hidden !== true) : source;
  let rows = visible.map((business) => ({
    id: business.id,
    slug: business.slug,
    name: business.name,
    description: business.description,
    category: business.category || null,
    logo: business.logo,
    banner: business.banner,
    address:
      business.address_public === false
        ? {
            colonia: business.address?.colonia || "",
            city: business.address?.city || "",
            zip: business.address?.zip || "",
          }
        : {
            street: business.address?.street || "",
            ext_num: business.address?.ext_num || "",
            colonia: business.address?.colonia || "",
            city: business.address?.city || "",
            zip: business.address?.zip || "",
          },
    timezone: business.timezone,
    products_count: business.products_count,
    reputation_exempt: business.reputation_exempt === true,
    consent_status: business.consent_status || "unverified",
    ...decorate(business, validOrigin),
  }));

  if (search) {
    const term = normalizeSearch(search).trim();
    if (term) rows = rows.filter((b) => businessMatches(b, term));
  }
  if (home) {
    const positions = new Map(visible.map((business) => [business.id, business.home_position]));
    return rows.sort((a, b) => {
      const positionA = positions.get(a.id) ?? 0;
      const positionB = positions.get(b.id) ?? 0;
      if (positionA !== positionB) return positionA - positionB;
      return a.id - b.id;
    });
  }
  return rows.sort((a, b) => {
    if (a.is_open !== b.is_open) return a.is_open ? -1 : 1;
    if (a.distance_km !== null && b.distance_km !== null) return a.distance_km - b.distance_km;
    return a.name.localeCompare(b.name);
  });
}

async function listMapPins(db, { lat, lng } = {}) {
  const rows = await listDirectory(db, { lat, lng });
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
      distance_km: b.distance_km,
    }));
}

async function listFeatured(db, { limit = 12 } = {}) {
  const { rows } = await db(
    `SELECT p.id, p.name, p.description, p.price, p.unit_key, p.image, p.stock,
            b.id AS business_id, b.slug AS business_slug, b.name AS business_name,
            b.logo AS business_logo, u.short_label AS unit_short, u.step AS unit_step,
            u.decimals AS unit_decimals
     FROM products p
     JOIN businesses b ON b.id = p.business_id
     LEFT JOIN unit_definitions u ON u.key = p.unit_key
     WHERE p.is_featured = true AND p.available = true AND b.active = true
       AND b.catalog_images_enabled = true
       AND b.profile_status IN ('community', 'active')
       AND p.image IS NOT NULL AND p.image <> ''
       AND (p.stock IS NULL OR p.stock > 0)
     ORDER BY p.created_at DESC
     LIMIT $1`,
    [Math.min(Math.max(parseInt(limit, 10) || 12, 1), 50)]
  );
  const withOptions = await productRepo.attachGroupingIds(
    db,
    await productRepo.attachOptions(db, rows)
  );
  return withOptions.map((row) => ({ ...row, price: toPrice(row.price) }));
}

async function listProductStacks(db, { businesses = 6, perBusiness = 5, lat, lng } = {}) {
  const businessLimit = Math.min(Math.max(parseInt(businesses, 10) || 6, 1), 6);
  const productLimit = Math.min(Math.max(parseInt(perBusiness, 10) || 5, 1), 5);

  const origin = toNum(lat) !== null && toNum(lng) !== null ? { lat: toNum(lat), lng: toNum(lng) } : null;

  const { rows: candidates } = await db(
    `SELECT DISTINCT b.id, b.slug, b.name, b.logo, b.address, b.hours, b.timezone, b.orders_paused,
            b.reputation_exempt, b.home_position, b.fulfillment_mode, b.delivery_fee
     FROM businesses b
     JOIN products p ON p.business_id = b.id AND p.available = true
       AND (p.stock IS NULL OR p.stock > 0)
     WHERE b.active = true AND b.catalog_images_enabled = true
       AND b.profile_status IN ('community', 'active')
       AND b.home_hidden = false
     ORDER BY b.home_position, b.id`
  );

  const ordered = candidates.map((business) => ({ ...business, ...decorate(business, origin) }));

  const selected = ordered.slice(0, businessLimit);

  if (!selected.length) return [];

  const ids = selected.map((business) => business.id);
  const { rows: products } = await db(
    `SELECT p.id, p.business_id, p.name, p.description, p.price, p.image, p.is_featured, p.unit_key, p.stock,
            u.short_label AS unit_short, u.step AS unit_step, u.decimals AS unit_decimals
     FROM products p
     LEFT JOIN unit_definitions u ON u.key = p.unit_key
      WHERE p.business_id = ANY($1) AND p.available = true
        AND p.image IS NOT NULL AND p.image <> ''
        AND (p.stock IS NULL OR p.stock > 0)
     ORDER BY p.business_id, p.display_order, p.id`,
    [ids]
  );
  const withOptions = await productRepo.attachGroupingIds(
    db,
    await productRepo.attachOptions(db, products)
  );
  for (const product of withOptions) {
    product.price = toPrice(product.price);
  }

  const byBusiness = new Map(ids.map((id) => [id, []]));
  for (const product of withOptions) {
    const list = byBusiness.get(product.business_id);
    if (list && list.length < productLimit) list.push(product);
  }

  return selected
    .map((business) => ({
      business: {
        id: business.id,
        slug: business.slug,
        name: business.name,
        logo: business.logo,
        is_open: business.is_open,
        distance_km: business.distance_km,
        orders_paused: business.orders_paused === true,
        reputation_exempt: business.reputation_exempt === true,
        fulfillment_mode: business.fulfillment_mode || "pickup",
        orders_enabled: (business.fulfillment_mode || "pickup") !== "menu_only",
        delivery_fee: Number(business.delivery_fee) || 0,
      },
      products: byBusiness.get(business.id) || [],
    }))
    .filter((stack) => stack.products.length > 0);
}

async function searchProducts(db, { search, lat, lng, limit } = {}) {
  const term = String(search ?? "").trim();
  if (!term) return [];

  const max = Math.min(Math.max(parseInt(limit, 10) || 30, 1), 50);
  const origin = toNum(lat) !== null && toNum(lng) !== null ? { lat: toNum(lat), lng: toNum(lng) } : null;

  const { rows } = await db(
    `SELECT p.id, p.name, p.description, p.price, p.image,
            p.is_featured, p.unit_key, p.stock,
            u.short_label AS unit_short, u.step AS unit_step, u.decimals AS unit_decimals,
            b.id AS business_id, b.slug AS business_slug, b.name AS business_name, b.logo AS business_logo,
            b.address, b.hours, b.timezone,
            b.orders_paused AS business_orders_paused,
            b.reputation_exempt AS business_reputation_exempt,
            b.catalog_images_enabled AS business_catalog_images_enabled,
            b.fulfillment_mode AS business_fulfillment_mode,
            b.delivery_fee AS business_delivery_fee
     FROM products p
     JOIN businesses b ON b.id = p.business_id
     LEFT JOIN unit_definitions u ON u.key = p.unit_key
     WHERE p.available = true
       AND (p.stock IS NULL OR p.stock > 0)
       AND b.active = true
       AND b.profile_status IN ('community', 'active')
       AND (p.name ILIKE $1 OR p.description ILIKE $1)
     ORDER BY p.display_order, p.id
     LIMIT $2`,
    [`%${term}%`, max]
  );
  const withOptions = await productRepo.attachGroupingIds(
    db,
    await productRepo.attachOptions(db, rows)
  );

  const results = withOptions.map((row) => {
    const meta = decorate(
      {
        address: row.address,
        hours: row.hours,
        timezone: row.timezone,
        orders_paused: row.business_orders_paused,
      },
      origin
    );
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      price: toPrice(row.price),
      image: row.image,
      is_featured: row.is_featured,
      unit_key: row.unit_key,
      unit_short: row.unit_short,
      unit_step: row.unit_step,
      unit_decimals: row.unit_decimals,
      grouping_ids: row.grouping_ids || [],
      options: row.options || [],
      business: {
        id: row.business_id,
        slug: row.business_slug,
        name: row.business_name,
        logo: row.business_logo,
        is_open: meta.is_open,
        distance_km: meta.distance_km,
        orders_paused: meta.orders_paused === true,
        reputation_exempt: row.business_reputation_exempt === true,
        catalog_images_enabled: row.business_catalog_images_enabled !== false,
        fulfillment_mode: row.business_fulfillment_mode || "pickup",
        orders_enabled: (row.business_fulfillment_mode || "pickup") !== "menu_only",
        delivery_fee: Number(row.business_delivery_fee) || 0,
      },
    };
  });

  return results;
}

async function getStorefront(db, slug, { lat, lng } = {}) {
  const business = await businessRepo.findBySlug(db, slug, { activeOnly: true });
  if (!business) return null;
  if (business.profile_status === "pending_confirmation") return null;

  const origin = toNum(lat) !== null && toNum(lng) !== null ? { lat: toNum(lat), lng: toNum(lng) } : null;
  const exactLocation = business.address_public !== false;
  const publicAddress = exactLocation
    ? business.address || {}
    : {
        colonia: business.address?.colonia || "",
        city: business.address?.city || "",
        zip: business.address?.zip || "",
      };

  const { rows: categories } = await db(
    "SELECT id, name FROM categories WHERE business_id = $1 ORDER BY name",
    [business.id]
  );
  const { rows: menuImages } = await db(
    `SELECT id, image
     FROM business_menu_images
     WHERE business_id = $1
     ORDER BY position, id`,
    [business.id]
  );
  const { rows: products } = await db(
    `SELECT p.id, p.category_id, p.name, p.description, p.sku, p.price, p.unit_key,
            p.image, p.images, p.available, p.is_featured, p.stock,
            u.step AS unit_step, u.decimals AS unit_decimals, u.short_label AS unit_short
     FROM products p
     LEFT JOIN unit_definitions u ON u.key = p.unit_key
     WHERE p.business_id = $1 AND p.available = true
       AND (p.stock IS NULL OR p.stock > 0)
     ORDER BY p.display_order, p.id`,
    [business.id]
  );
  const withOptions = await productRepo.attachGroupingIds(
    db,
    await productRepo.attachOptions(db, products)
  );
  for (const product of withOptions) {
    product.price = toPrice(product.price);
  }
  const { rows: units } = await db(
    "SELECT key, name, short_label, step, decimals FROM unit_definitions WHERE active = true ORDER BY sort_order, id"
  );
  const { rows: groupings } = await db(
    `SELECT g.id, g.name, g.image, COUNT(DISTINCT p.id)::int AS product_count
     FROM groupings g
     JOIN grouping_products gp ON gp.grouping_id = g.id
     JOIN products p ON p.id = gp.product_id AND p.available = true
       AND (p.stock IS NULL OR p.stock > 0)
     WHERE g.business_id = $1
     GROUP BY g.id
     ORDER BY g.name`,
    [business.id]
  );

  return {
    business: {
      id: business.id,
      slug: business.slug,
      name: business.name,
      description: business.description,
      logo: business.logo,
      banner: business.banner,
      menu_images: menuImages,
      address: publicAddress,
      timezone: business.timezone,
      hours: normalizeHours(business.hours),
      delivery_time_estimate: business.delivery_time_estimate || null,
      reputation_exempt: business.reputation_exempt === true,
      consent_status: business.consent_status || "unverified",
      catalog_images_enabled: business.catalog_images_enabled !== false,
      profile_status: business.profile_status || "active",
      verified: business.verified === true,
      address_public: exactLocation,
      fulfillment_mode: business.fulfillment_mode || "pickup",
      orders_enabled: (business.fulfillment_mode || "pickup") !== "menu_only",
      delivery_fee: Number(business.delivery_fee) || 0,
      delivery_min_order: Number(business.delivery_min_order) || 0,
      delivery_notes: business.delivery_notes || "",
      delivery_enabled: business.delivery_enabled === true,
      direct_sales_enabled: effectiveDirectSales(business),
      pickup_enabled: effectivePickup(business),
      self_fulfillment_status: business.self_fulfillment_status || "disabled",
      direct_delivery_mode: business.direct_delivery_mode || "fixed",
      direct_delivery_fixed_fee: Number(business.direct_delivery_fixed_fee) || 0,
      direct_delivery_block_meters: Number(business.direct_delivery_block_meters) || 100,
      direct_delivery_block_price: Number(business.direct_delivery_block_price) || 0,
      direct_delivery_max_distance_km:
        business.direct_delivery_max_distance_km === null ||
        business.direct_delivery_max_distance_km === undefined
          ? null
          : Number(business.direct_delivery_max_distance_km),
      direct_delivery_time_estimate: business.direct_delivery_time_estimate || null,
      ...decorate(business, origin),
    },
    categories,
    products: withOptions,
    units,
    groupings,
  };
}

export { listDirectory, listMapPins, listFeatured, listProductStacks, searchProducts, getStorefront };
export default { listDirectory, listMapPins, listFeatured, listProductStacks, searchProducts, getStorefront };
