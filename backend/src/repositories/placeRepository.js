import { haversine } from "../../helpers/distance.js";
import { approximateCoords } from "../../helpers/places.js";

const PUBLIC_STATUSES = ["community", "active"];
const PENDING_STATUS = "pending_confirmation";

function mapNearbyRow(row, originLat, originLng) {
  const distance = haversine(originLat, originLng, Number(row.latitude), Number(row.longitude));
  const coords = row.address_public
    ? { latitude: Number(row.latitude), longitude: Number(row.longitude) }
    : approximateCoords(row.latitude, row.longitude, 3);
  const { address, ...rest } = row;
  return {
    ...rest,
    ...coords,
    address: row.address_public ? address : null,
    distance_km: Number(distance.toFixed(2)),
  };
}

async function findNearby(db, { lat, lng, radiusKm = 5, limit = 20, includePending = false } = {}) {
  const latitude = Number(lat);
  const longitude = Number(lng);
  const radius = Math.min(Math.max(Number(radiusKm) || 5, 0.1), 50);
  const max = Math.min(Math.max(Number(limit) || 20, 1), 50);
  const statuses = includePending ? [...PUBLIC_STATUSES, PENDING_STATUS] : PUBLIC_STATUSES;

  const latDelta = radius / 111;
  const lngDelta = radius / (111 * Math.max(0.2, Math.cos((latitude * Math.PI) / 180)));

  const { rows } = await db(
    `SELECT b.id, b.slug, b.name, b.category, b.logo, b.banner,
            b.latitude, b.longitude, b.profile_status, b.verified,
            b.rating_avg, b.rating_count, b.recommendations_count,
            b.neighborhood, b.fulfillment_mode, b.address_public, b.address,
            b.created_by, u.explorer_rank AS creator_rank
     FROM businesses b
     LEFT JOIN users u ON u.uid = b.created_by
     WHERE b.active = true
       AND b.latitude IS NOT NULL
       AND b.longitude IS NOT NULL
       AND b.profile_status = ANY($5::text[])
       AND b.latitude BETWEEN $1::numeric - $3::numeric AND $1::numeric + $3::numeric
       AND b.longitude BETWEEN $2::numeric - $4::numeric AND $2::numeric + $4::numeric
     LIMIT 200`,
    [latitude, longitude, latDelta, lngDelta, statuses]
  );

  return rows
    .map((row) => mapNearbyRow(row, latitude, longitude))
    .filter((row) => row.distance_km <= radius)
    .sort((a, b) => a.distance_km - b.distance_km)
    .slice(0, max);
}

async function findByPlaceKey(db, placeKey) {
  const { rows } = await db(
    `SELECT id, slug, name, category, latitude, longitude, profile_status
     FROM businesses
     WHERE place_key = $1
     LIMIT 1`,
    [placeKey]
  );
  return rows[0] || null;
}

async function countConfirmations(db, businessId) {
  const { rows } = await db(
    "SELECT COUNT(*)::int AS count FROM place_confirmations WHERE business_id = $1",
    [businessId]
  );
  return rows[0]?.count || 0;
}

async function discover(db) {
  const [categories, neighborhoods, topRated, lists] = await Promise.all([
    db(
      `SELECT category, COUNT(*)::int AS count
       FROM businesses
       WHERE active = true
         AND profile_status IN ('community', 'active')
         AND category IS NOT NULL
         AND category <> ''
       GROUP BY category
       ORDER BY count DESC, category ASC`
    ),
    db(
      `SELECT neighborhood, COUNT(*)::int AS count
       FROM businesses
       WHERE active = true
         AND profile_status IN ('community', 'active')
         AND neighborhood IS NOT NULL
         AND neighborhood <> ''
       GROUP BY neighborhood
       ORDER BY count DESC, neighborhood ASC
       LIMIT 20`
    ),
    db(
      `SELECT id, slug, name, category, logo, neighborhood,
              rating_avg, rating_count, recommendations_count, verified, fulfillment_mode
       FROM businesses
       WHERE active = true AND profile_status IN ('community', 'active')
       ORDER BY rating_avg DESC, rating_count DESC, recommendations_count DESC, created_at DESC
       LIMIT 12`
    ),
    db(
      `SELECT l.id, l.title, l.slug, l.description, l.is_curated,
              COUNT(i.business_id)::int AS items_count
       FROM business_lists l
       LEFT JOIN business_list_items i ON i.list_id = l.id
       WHERE l.is_public = true
       GROUP BY l.id
       ORDER BY l.is_curated DESC, l.created_at DESC
       LIMIT 10`
    ),
  ]);

  return {
    categories: categories.rows,
    neighborhoods: neighborhoods.rows,
    top_rated: topRated.rows,
    lists: lists.rows,
  };
}

const PLACE_SELECT = `
  SELECT b.*, u.explorer_rank AS creator_rank,
         u.first_name AS creator_first_name, u.last_name AS creator_last_name,
         (SELECT COUNT(*)::int FROM place_confirmations pc
          WHERE pc.business_id = b.id) AS confirmation_count
  FROM businesses b
  LEFT JOIN users u ON u.uid = b.created_by
`;

async function findPlaceById(db, id) {
  const { rows } = await db(`${PLACE_SELECT} WHERE b.id = $1`, [id]);
  return rows[0] || null;
}

async function listMine(db, userId) {
  const { rows } = await db(
    `${PLACE_SELECT}
     WHERE b.created_by = $1 AND b.source = 'community'
     ORDER BY b.created_at DESC`,
    [userId]
  );
  return rows;
}

async function countUserPlacesToday(db, userId) {
  const { rows } = await db(
    `SELECT COUNT(*)::int AS count
     FROM businesses
     WHERE created_by = $1
       AND source = 'community'
       AND created_at >= date_trunc('day', now())`,
    [userId]
  );
  return rows[0]?.count || 0;
}

async function findGeohashCandidate(db, geohash) {
  const { rows } = await db(
    `SELECT id, slug, name, profile_status
     FROM businesses
     WHERE geohash = $1
       AND active = true
       AND profile_status IN ('pending_confirmation', 'community', 'active')
     LIMIT 1`,
    [geohash]
  );
  return rows[0] || null;
}

async function addConfirmation(db, { businessId, userId, latitude, longitude }) {
  const { rows } = await db(
    `INSERT INTO place_confirmations (business_id, user_id, latitude, longitude)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (business_id, user_id) DO NOTHING
     RETURNING id`,
    [businessId, userId, latitude, longitude]
  );
  return rows[0] || null;
}

async function publishPlace(db, id) {
  const { rows } = await db(
    `UPDATE businesses
     SET profile_status = 'community', confirmed_at = now()
     WHERE id = $1 AND profile_status = 'pending_confirmation'
     RETURNING *`,
    [id]
  );
  return rows[0] || null;
}

async function listConfirmationCounts(db, ids) {
  if (!ids.length) return new Map();
  const { rows } = await db(
    `SELECT business_id, COUNT(*)::int AS count
     FROM place_confirmations
     WHERE business_id = ANY($1::int[])
     GROUP BY business_id`,
    [ids]
  );
  return new Map(rows.map((row) => [row.business_id, row.count]));
}

async function createCommunityPlace(db, data) {
  const { rows } = await db(
    `INSERT INTO businesses
       (slug, name, description, category, logo, address, hours, timezone, active,
        profile_status, source, created_by, latitude, longitude, geohash, place_key,
        neighborhood, fulfillment_mode, address_public, verified)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, '{}'::jsonb, $7, true,
             'pending_confirmation', 'community', $8, $9, $10, $11, $12,
             $13, 'menu_only', $14, false)
     RETURNING id`,
    [
      data.slug,
      data.name,
      data.description,
      data.category,
      data.photoUrl,
      JSON.stringify(data.address),
      data.timezone,
      data.createdBy,
      data.latitude,
      data.longitude,
      data.geohash,
      data.placeKey,
      data.neighborhood,
      data.addressPublic,
    ]
  );
  return findPlaceById(db, rows[0].id);
}

export {
  PUBLIC_STATUSES,
  PENDING_STATUS,
  findNearby,
  findByPlaceKey,
  countConfirmations,
  discover,
  findPlaceById,
  listMine,
  countUserPlacesToday,
  findGeohashCandidate,
  addConfirmation,
  publishPlace,
  listConfirmationCounts,
  createCommunityPlace,
};
export default {
  PUBLIC_STATUSES,
  PENDING_STATUS,
  findNearby,
  findByPlaceKey,
  countConfirmations,
  discover,
  findPlaceById,
  listMine,
  countUserPlacesToday,
  findGeohashCandidate,
  addConfirmation,
  publishPlace,
  listConfirmationCounts,
  createCommunityPlace,
};
