import { GOOGLE_MAPS_API_KEY, JALISCO_NAME } from '../config.js';

function extractAddressComponents(components) {
  const result = {};
  for (const c of components) {
    const type = c.types[0];
    if (!result[type]) result[type] = c.long_name;
  }
  return {
    ext_num: result.street_number || '',
    street: result.route || '',
    zip: result.postal_code || '',
    colonia: result.sublocality_level_1 || result.neighborhood || '',
    city: result.locality || result.administrative_area_level_2 || '',
  };
}

const assertKey = () => {
  if (!GOOGLE_MAPS_API_KEY || GOOGLE_MAPS_API_KEY.startsWith('CHANGE_ME')) {
    throw Object.assign(new Error('GOOGLE_MAPS_API_KEY no configurado'), { status: 500 });
  }
};

const assertGeocodeStatus = (json) => {
  if (json.status === 'ZERO_RESULTS' || !json.results?.length) {
    throw Object.assign(new Error('NO_RESULT'), { status: 404 });
  }
  if (json.status === 'OVER_QUERY_LIMIT' || json.status === 'OVER_DAILY_LIMIT') {
    throw Object.assign(new Error('PROVIDER_RATE_LIMIT'), { status: 429 });
  }
  if (json.status === 'REQUEST_DENIED' || json.status === 'INVALID_REQUEST') {
    throw Object.assign(new Error(json.error_message || 'Error al consultar el geocoder'), { status: 502 });
  }
};

const jaliscoComponents = `country:MX|administrative_area:${JALISCO_NAME}`;

export async function geocodeAddress(query, limit = 1) {
  assertKey();
  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query)}&components=${encodeURIComponent(jaliscoComponents)}&language=es&key=${GOOGLE_MAPS_API_KEY}`;
  const res = await fetch(url);
  const json = await res.json();
  assertGeocodeStatus(json);
  const results = json.results.slice(0, limit).map((result) => ({
    lat: result.geometry?.location?.lat,
    lon: result.geometry?.location?.lng,
    display_name: result.formatted_address || '',
    address: extractAddressComponents(result.address_components || []),
  }));
  return {
    data: {
      lat: results[0].lat,
      lon: results[0].lon,
      display_name: results[0].display_name,
    },
    results,
  };
}

export async function reverseGeocodeAddress(latitude, longitude) {
  assertKey();
  const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(`${latitude},${longitude}`)}&components=${encodeURIComponent(jaliscoComponents)}&language=es&key=${GOOGLE_MAPS_API_KEY}`;
  const res = await fetch(url);
  const json = await res.json();
  assertGeocodeStatus(json);
  const result = json.results[0];
  return {
    latitude: result.geometry?.location?.lat,
    longitude: result.geometry?.location?.lng,
    display_name: result.formatted_address || '',
    address: extractAddressComponents(result.address_components || []),
  };
}

export { extractAddressComponents };
