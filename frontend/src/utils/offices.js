import { haversine } from "./distance.js";

export function nearestOffice(offices, baseLatitude, baseLongitude) {
  const lat = Number(baseLatitude);
  const lng = Number(baseLongitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  let nearest = null;
  for (const office of offices || []) {
    const officeLat = Number(office.latitude);
    const officeLng = Number(office.longitude);
    if (!Number.isFinite(officeLat) || !Number.isFinite(officeLng)) continue;
    const distance = haversine(lat, lng, officeLat, officeLng);
    if (!nearest || distance < nearest.distance_km) {
      nearest = { office, distance_km: distance };
    }
  }
  return nearest;
}

export default { nearestOffice };
