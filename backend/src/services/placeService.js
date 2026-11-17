import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  TooManyRequestsError,
  ValidationError,
} from "../errors/AppError.js";
import { haversine } from "../../helpers/distance.js";
import {
  buildPlaceKey,
  geohashEncode,
  isValidCoord,
  approximateCoords,
} from "../../helpers/places.js";
import placeRepository from "../repositories/placeRepository.js";
import explorerService from "./explorerService.js";

const REQUIRED_BY_RANK = {
  novato: 3,
  explorador: 2,
  gallo: 1,
  viejito_sabio: 0,
};

const CHECKIN_CREATE_KM = 0.1;
const CHECKIN_CONFIRM_KM = 0.2;
const DAILY_CONFIRMATION_XP_LIMIT = 5;

const slugify = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);

const requiredForRank = (rank) => REQUIRED_BY_RANK[rank] ?? REQUIRED_BY_RANK.novato;

async function findUser(query, userId) {
  const { rows } = await query(
    `SELECT uid, first_name, last_name, phone_verified, explorer_rank,
            is_super_admin, strikes, created_at
     FROM users WHERE uid = $1`,
    [userId]
  );
  return rows[0] || null;
}

function assertProfile(user, { requireAge = false } = {}) {
  if (!user) throw new NotFoundError("Usuario no encontrado", "user_not_found");
  if (!user.phone_verified) {
    throw new ForbiddenError("Verifica tu teléfono para continuar", "phone_not_verified");
  }
  if (!String(user.first_name || "").trim() || !String(user.last_name || "").trim()) {
    throw new ForbiddenError(
      "Completa tu nombre y apellido para continuar",
      "profile_incomplete"
    );
  }
  if (Number(user.strikes) > 0) {
    throw new ForbiddenError(
      "Tu cuenta tiene reportes válidos; no puedes continuar",
      "account_strikes"
    );
  }
  if (requireAge && !user.is_super_admin) {
    const ageMs = Date.now() - new Date(user.created_at).getTime();
    if (ageMs < 7 * 24 * 60 * 60 * 1000) {
      throw new ForbiddenError(
        "Tu cuenta debe tener al menos 7 días para confirmar lugares",
        "account_too_new"
      );
    }
  }
}

function parseCoordinates(payload, fields) {
  const values = {};
  for (const field of fields) {
    const value = Number(payload[field]);
    if (!Number.isFinite(value)) {
      throw new ValidationError("La ubicación es requerida", "invalid_location");
    }
    values[field] = value;
  }
  if (!isValidCoord(values[fields[0]], values[fields[1]])) {
    throw new ValidationError("La ubicación no es válida", "invalid_location");
  }
  return values;
}

async function uniqueSlug(query, name) {
  const base = slugify(name) || "lugar";
  let slug = base;
  for (let index = 0; index < 5; index += 1) {
    const { rows } = await query("SELECT 1 FROM businesses WHERE slug = $1 LIMIT 1", [slug]);
    if (!rows.length) return slug;
    slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
  }
  return `${base}-${Date.now().toString(36)}`;
}

function normalizeAddress(payload = {}) {
  const address = payload.address && typeof payload.address === "object" ? payload.address : {};
  return {
    street: String(address.street || "").trim().slice(0, 160),
    ext_num: String(address.ext_num || "").trim().slice(0, 20),
    colonia: String(address.colonia || payload.neighborhood || "").trim().slice(0, 120),
    city: String(address.city || "").trim().slice(0, 120),
    zip: String(address.zip || "").trim().slice(0, 10),
  };
}

function serializePlace(row, { viewerId = null, canSeeExact = false } = {}) {
  if (!row) return null;
  const required = requiredForRank(row.creator_rank);
  const count = Number(row.confirmation_count) || 0;
  const rawAddress = row.address || {};
  const exact = canSeeExact || row.address_public === true;
  const address = exact
    ? rawAddress
    : { colonia: rawAddress.colonia || "", city: rawAddress.city || "" };
  const coords = exact
    ? { latitude: Number(row.latitude), longitude: Number(row.longitude) }
    : approximateCoords(row.latitude, row.longitude, 3);

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    category: row.category,
    logo: row.logo,
    neighborhood: row.neighborhood,
    ...coords,
    address,
    address_public: row.address_public === true,
    profile_status: row.profile_status,
    verified: row.verified === true,
    created_by: row.created_by,
    creator: {
      uid: row.created_by,
      name: [row.creator_first_name, row.creator_last_name].filter(Boolean).join(" "),
      rank: row.creator_rank || "novato",
    },
    confirmation_count: count,
    required_confirmations: required,
    confirmations_remaining: Math.max(0, required - count),
    is_mine: viewerId != null && row.created_by === viewerId,
    created_at: row.created_at,
    confirmed_at: row.confirmed_at,
    ...(row.distance_km !== undefined ? { distance_km: row.distance_km } : {}),
  };
}

async function createPlace(query, userId, payload = {}) {
  const name = String(payload.name || "").trim();
  if (name.length < 2) throw new ValidationError("Escribe el nombre del lugar", "invalid_name");
  if (name.length > 120) throw new ValidationError("El nombre es muy largo", "invalid_name");

  const description = String(payload.description || "").trim();
  if (description.length < 20) {
    throw new ValidationError(
      "Escribe una descripción de al menos 20 caracteres",
      "invalid_description"
    );
  }
  if (description.length > 1000) {
    throw new ValidationError("La descripción no puede exceder 1000 caracteres", "invalid_description");
  }

  const category = payload.category ? String(payload.category).slice(0, 40) : null;
  const address = normalizeAddress(payload);
  if (!address.street && !address.colonia) {
    throw new ValidationError("Indica la calle o la colonia del lugar", "invalid_address");
  }

  const { latitude, longitude } = parseCoordinates(payload, ["latitude", "longitude"]);
  const { checkin_latitude, checkin_longitude } = parseCoordinates(payload, [
    "checkin_latitude",
    "checkin_longitude",
  ]);
  const checkinDistanceKm = haversine(
    checkin_latitude,
    checkin_longitude,
    latitude,
    longitude
  );
  if (checkinDistanceKm > CHECKIN_CREATE_KM) {
    throw new ForbiddenError(
      "Debes estar a menos de 100 m del lugar para agregarlo",
      "checkin_too_far"
    );
  }

  const user = await findUser(query, userId);
  assertProfile(user);

  const createdToday = await placeRepository.countUserPlacesToday(query, userId);
  if (!user.is_super_admin && createdToday >= 1) {
    throw new TooManyRequestsError(
      "Solo puedes agregar un lugar por día",
      "daily_limit"
    );
  }

  const placeKey = buildPlaceKey(name, latitude, longitude);
  if (!placeKey) throw new ValidationError("El nombre o la ubicación no son válidos", "invalid_place");

  const duplicateKey = await placeRepository.findByPlaceKey(query, placeKey);
  if (duplicateKey) {
    const error = new ConflictError(
      `Ya existe un lugar parecido: ${duplicateKey.name}`,
      "duplicate_place"
    );
    error.details = { candidate: duplicateKey };
    throw error;
  }

  const geohash = geohashEncode(latitude, longitude, 7);
  const geohashCandidate = await placeRepository.findGeohashCandidate(query, geohash);
  if (geohashCandidate) {
    const error = new ConflictError(
      `Ya hay un lugar en esta zona: ${geohashCandidate.name}`,
      "duplicate_place"
    );
    error.details = { candidate: geohashCandidate };
    throw error;
  }

  const nearby = await placeRepository.findNearby(query, {
    lat: latitude,
    lng: longitude,
    radiusKm: 0.05,
    limit: 5,
    includePending: true,
  });
  if (nearby.length) {
    const candidate = nearby[0];
    const error = new ConflictError(
      `Ya hay un lugar muy cerca: ${candidate.name}`,
      "duplicate_place"
    );
    error.details = { candidate };
    throw error;
  }

  const slug = await uniqueSlug(query, name);
  let place = await placeRepository.createCommunityPlace(query, {
    slug,
    name,
    description,
    category,
    photoUrl: payload.photo_url ? String(payload.photo_url).slice(0, 500) : null,
    address: { ...address, latitude, longitude },
    timezone: "America/Mexico_City",
    createdBy: userId,
    latitude,
    longitude,
    geohash,
    placeKey,
    neighborhood: String(payload.neighborhood || address.colonia || "").slice(0, 80),
    addressPublic: payload.address_public === true,
  });

  if (user.is_super_admin) {
    await placeRepository.publishPlace(query, place.id);
    place = await placeRepository.findPlaceById(query, place.id);
  }

  try {
    await explorerService.awardXp(query, {
      userId,
      eventKey: `place:${place.id}:created`,
      eventType: "place_created",
      points: 10,
      refType: "business",
      refId: String(place.id),
    });
    await explorerService.awardBadge(query, userId, "primer-pin");
  } catch (error) {
    console.error(`[places:xp] ${error.message}`);
  }

  return serializePlace(place, { viewerId: userId, canSeeExact: true });
}

async function listMine(query, userId) {
  const rows = await placeRepository.listMine(query, userId);
  return rows.map((row) => serializePlace(row, { viewerId: userId, canSeeExact: true }));
}

async function pendingNearby(query, userId, params = {}) {
  const lat = Number(params.lat);
  const lng = Number(params.lng);
  if (!isValidCoord(lat, lng)) {
    throw new ValidationError("La ubicación es requerida", "invalid_location");
  }
  const radiusKm = Math.min(Math.max(Number(params.radius) || 5, 0.1), 20);
  const rows = await placeRepository.findNearby(query, {
    lat,
    lng,
    radiusKm,
    limit: 30,
    includePending: true,
  });
  const pending = rows.filter(
    (row) =>
      row.profile_status === "pending_confirmation" &&
      row.created_by !== userId
  );
  const counts = await placeRepository.listConfirmationCounts(
    query,
    pending.map((row) => row.id)
  );
  return pending.map((row) =>
    serializePlace(
      { ...row, confirmation_count: counts.get(row.id) || 0 },
      { viewerId: userId, canSeeExact: false }
    )
  );
}

async function getPlace(query, id, viewerId = null) {
  const place = await placeRepository.findPlaceById(query, id);
  if (!place) throw new NotFoundError("Lugar no encontrado", "place_not_found");
  const viewer = viewerId ? await findUser(query, viewerId) : null;
  const superAdmin = viewer?.is_super_admin === true;
  const isCreator = viewerId != null && place.created_by === viewerId;

  if (!["community", "active"].includes(place.profile_status) && !isCreator && !superAdmin) {
    throw new NotFoundError("Lugar no encontrado", "place_not_found");
  }

  return serializePlace(place, {
    viewerId,
    canSeeExact: isCreator || superAdmin || place.address_public === true,
  });
}

async function awardConfirmationXp(query, { placeId, userId }) {
  try {
    const daily = await query(
      `SELECT COUNT(*)::int AS count
       FROM explorer_events
       WHERE user_id = $1
         AND event_type = 'place_confirmation'
         AND created_at >= date_trunc('day', now())`,
      [userId]
    );
    if (daily.rows[0].count >= DAILY_CONFIRMATION_XP_LIMIT) return;
    await explorerService.awardXp(query, {
      userId,
      eventKey: `place:${placeId}:confirm:${userId}`,
      eventType: "place_confirmation",
      points: 10,
      refType: "business",
      refId: String(placeId),
    });
  } catch (error) {
    console.error(`[places:xp] ${error.message}`);
  }
}

async function awardCreatorXp(query, { place, count, published }) {
  try {
    if (count === 1) {
      await explorerService.awardXp(query, {
        userId: place.created_by,
        eventKey: `place:${place.id}:first_confirmation`,
        eventType: "place_first_confirmation",
        points: 40,
        refType: "business",
        refId: String(place.id),
      });
    }
    if (published) {
      await explorerService.awardXp(query, {
        userId: place.created_by,
        eventKey: `place:${place.id}:published`,
        eventType: "place_published",
        points: 50,
        refType: "business",
        refId: String(place.id),
      });
    }
  } catch (error) {
    console.error(`[places:xp] ${error.message}`);
  }
}

async function confirmPlace(query, userId, placeId, payload = {}) {
  const place = await placeRepository.findPlaceById(query, placeId);
  if (!place) throw new NotFoundError("Lugar no encontrado", "place_not_found");
  if (place.profile_status !== "pending_confirmation") {
    throw new ConflictError("Este lugar ya está publicado", "place_already_published");
  }
  if (place.created_by === userId) {
    throw new ValidationError("No puedes confirmar tu propio lugar", "own_place");
  }

  const user = await findUser(query, userId);
  assertProfile(user, { requireAge: true });

  const { latitude, longitude } = parseCoordinates(payload, ["latitude", "longitude"]);
  const distanceKm = haversine(latitude, longitude, Number(place.latitude), Number(place.longitude));
  if (distanceKm > CHECKIN_CONFIRM_KM) {
    throw new ForbiddenError(
      "Debes estar a menos de 200 m del lugar para confirmarlo",
      "checkin_too_far"
    );
  }

  const inserted = await placeRepository.addConfirmation(query, {
    businessId: place.id,
    userId,
    latitude,
    longitude,
  });
  if (!inserted) {
    throw new ConflictError("Ya confirmaste este lugar", "already_confirmed");
  }

  let count = await placeRepository.countConfirmations(query, place.id);
  const required = requiredForRank(place.creator_rank);
  let published = false;
  if (count >= required) {
    const updated = await placeRepository.publishPlace(query, place.id);
    published = Boolean(updated);
  }
  if (published) count = await placeRepository.countConfirmations(query, place.id);

  await awardCreatorXp(query, { place, count, published });
  await awardConfirmationXp(query, { placeId: place.id, userId });

  return {
    confirmation_count: count,
    required_confirmations: required,
    confirmations_remaining: Math.max(0, required - count),
    published,
  };
}

export {
  REQUIRED_BY_RANK,
  requiredForRank,
  serializePlace,
  createPlace,
  listMine,
  pendingNearby,
  getPlace,
  confirmPlace,
};
export default {
  REQUIRED_BY_RANK,
  requiredForRank,
  serializePlace,
  createPlace,
  listMine,
  pendingNearby,
  getPlace,
  confirmPlace,
};
