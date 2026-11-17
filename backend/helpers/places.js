const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";

const GENERIC_WORDS = new Set([
  "restaurante",
  "restaurant",
  "cocina",
  "fonda",
  "taqueria",
  "pizzeria",
  "cafeteria",
  "cafe",
  "food",
  "comida",
  "antojitos",
  "antojito",
  "bar",
  "cantina",
  "sushi",
  "tortas",
  "loncheria",
]);

function normalizeName(name = "") {
  return String(name)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Heurística conservadora: solo quita palabras genéricas al final.
function coreName(name = "") {
  const tokens = normalizeName(name).split(" ").filter(Boolean);
  while (tokens.length > 1 && GENERIC_WORDS.has(tokens[tokens.length - 1])) {
    tokens.pop();
  }
  return tokens.join(" ");
}

function roundCoord(value, decimals = 4) {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return Number(number.toFixed(decimals));
}

function isValidCoord(lat, lng) {
  const latitude = Number(lat);
  const longitude = Number(lng);
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

function buildPlaceKey(name, lat, lng) {
  const normalized = normalizeName(name);
  const rLat = roundCoord(lat);
  const rLng = roundCoord(lng);
  if (!normalized || rLat === null || rLng === null) return null;
  return `${normalized}|${rLat}|${rLng}`;
}

// Geohash estándar (base32). Precisión 7 ≈ 153 m; 8 ≈ 38 m.
function geohashEncode(lat, lng, precision = 7) {
  if (!isValidCoord(lat, lng)) return null;
  const latitude = Number(lat);
  const longitude = Number(lng);
  const chars = Math.min(Math.max(Number(precision) || 7, 1), 12);

  let latMin = -90;
  let latMax = 90;
  let lngMin = -180;
  let lngMax = 180;
  let hash = "";
  let bit = 0;
  let ch = 0;
  let even = true;

  while (hash.length < chars) {
    if (even) {
      const mid = (lngMin + lngMax) / 2;
      if (longitude >= mid) {
        ch = (ch << 1) + 1;
        lngMin = mid;
      } else {
        ch <<= 1;
        lngMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (latitude >= mid) {
        ch = (ch << 1) + 1;
        latMin = mid;
      } else {
        ch <<= 1;
        latMax = mid;
      }
    }
    even = !even;
    bit += 1;
    if (bit === 5) {
      hash += BASE32[ch];
      bit = 0;
      ch = 0;
    }
  }

  return hash;
}

function approximateCoords(lat, lng, decimals = 3) {
  return {
    latitude: roundCoord(lat, decimals),
    longitude: roundCoord(lng, decimals),
  };
}

export {
  normalizeName,
  coreName,
  roundCoord,
  isValidCoord,
  buildPlaceKey,
  geohashEncode,
  approximateCoords,
};
export default {
  normalizeName,
  coreName,
  roundCoord,
  isValidCoord,
  buildPlaceKey,
  geohashEncode,
  approximateCoords,
};
