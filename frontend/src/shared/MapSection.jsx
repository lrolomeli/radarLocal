import { useState, useEffect, useRef } from "react";
import { APIProvider, Map, useMap } from "@vis.gl/react-google-maps";
import { Check, Crosshair, MapPinSearch, Pencil } from "lucide-react";
import { addressService } from "../services/addressService.js";
import { GOOGLE_MAPS_API_KEY } from "../config.js";

const DEFAULT_CENTER = { lat: 20.6597, lng: -103.3496 };

const toLngLat = (lat, lng) => {
  const la = typeof lat === "string" ? parseFloat(lat) : lat;
  const ln = typeof lng === "string" ? parseFloat(lng) : lng;
  if (Number.isNaN(Number(la)) || Number.isNaN(Number(ln))) return null;
  return { lat: Number(la), lng: Number(ln) };
};

const MAP_STYLES = [
  { elementType: "geometry", stylers: [{ color: "#f5f0eb" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#6b5b4a" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#fffcf8" }] },
  { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#e0dbd5" }] },
  { featureType: "administrative.locality", elementType: "labels.text.fill", stylers: [{ color: "#6b5b4a" }] },
  { featureType: "poi", elementType: "geometry", stylers: [{ color: "#ede8e2" }] },
  { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#5c5c5c" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#ede8e2" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#fffcf8" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#e0dbd5" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#6b6b6b" }] },
  { featureType: "transit", elementType: "geometry", stylers: [{ color: "#ede8e2" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#e0dbd5" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#6b6b6b" }] },
];

function CenterController({ center, onMove }) {
  const map = useMap();
  const prevRef = useRef(null);
  useEffect(() => {
    if (!center || !map) return;
    const lat = center[0] !== undefined ? Number(center[0]) : Number(center.lat);
    const lng = center[1] !== undefined ? Number(center[1]) : Number(center.lng);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return;
    const current = map.getCenter?.();
    if (!current) return;
    const prev = prevRef.current;
    if (prev && Math.abs(prev.lat - lat) < 0.000001 && Math.abs(prev.lng - lng) < 0.000001) return;
    prevRef.current = { lat, lng };
    const curLat = current.lat?.();
    const curLng = current.lng?.();
    const far = Math.abs(curLat - lat) > 0.000001 || Math.abs(curLng - lng) > 0.000001;
    if (far) map.panTo({ lat, lng });
    if (onMove) onMove(lat, lng);
  }, [center, map, onMove]);
  return null;
}

const MapSection = ({
  values,
  onChange,
  mapCenter,
  onMapCenterChange,
  onUseGeoLocation,
  geoLoading,
  compact,
  onError,
  onGeocoded,
  onPinChange,
  geoProcessing,
  geocodeSetsValues = true,
  readOnly = false,
  pinLocked = false,
  pinEditing = false,
  onEditPin,
  onDoneEditPin,
}) => {
  const [internalMapCenter, setInternalMapCenter] = useState(
    mapCenter ? toLngLat(mapCenter[0], mapCenter[1]) : null
  );
  const [geoActive, setGeoActive] = useState(false);
  const [searching, setSearching] = useState(false);
  const prevGeoLoading = useRef(false);
  const userInteractedRef = useRef(false);
  const lastPinRef = useRef(null);

  useEffect(() => {
    if (prevGeoLoading.current && !geoLoading) setGeoActive(true);
    prevGeoLoading.current = geoLoading;
  }, [geoLoading]);

  useEffect(() => {
    if (mapCenter) {
      setInternalMapCenter(toLngLat(mapCenter[0], mapCenter[1]));
    } else if (values?.latitude && values?.longitude) {
      setInternalMapCenter(toLngLat(values.latitude, values.longitude));
    }
  }, [mapCenter, values?.latitude, values?.longitude]);

  const handleCenterChanged = (lat, lng) => {
    if (onChange) onChange("latitude", lat);
    if (onChange) onChange("longitude", lng);
  };

  const handleDragEnd = (lat, lng) => {
    handleCenterChanged(lat, lng);
    setGeoActive(false);
    const prev = lastPinRef.current;
    if (prev && Math.abs(prev.lat - lat) < 0.000001 && Math.abs(prev.lng - lng) < 0.000001) return;
    lastPinRef.current = { lat, lng };
    if (onPinChange) onPinChange(lat, lng);
  };

  const geocode = async (silent = false) => {
    const query = [values.street, values.ext_num, values.colonia, values.city, values.zip]
      .filter(Boolean)
      .join(", ");
    if (!query.trim()) {
      if (onGeocoded) onGeocoded("not_found");
      return;
    }

    const search = async (q) => {
      let delay = 500;
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const data = await addressService.geocode(q, 1);
          return { result: data?.data || null, rateLimited: false, error: null };
        } catch (e) {
          const status = e?.status;
          if (status === 429 || !status || status >= 500) {
            if (attempt === 3) return { result: null, rateLimited: status === 429, error: true };
            await new Promise((r) => setTimeout(r, delay));
            delay *= 2;
          } else {
            return { result: null, rateLimited: false, error: status === 404 ? "not_found" : "error" };
          }
        }
      }
      return { result: null, rateLimited: false, error: true };
    };

    const { result, rateLimited, error } = await search(query);
    if (result) {
      const lat = parseFloat(result.lat);
      const lng = parseFloat(result.lon);
      if (geocodeSetsValues && onChange) {
        onChange("latitude", lat);
        onChange("longitude", lng);
      }
      if (onMapCenterChange) onMapCenterChange([lat, lng]);
      if (onGeocoded) onGeocoded("found");
    } else if (error === "not_found") {
      if (onGeocoded) onGeocoded("not_found");
      if (!silent && onError) onError("No se encontró la ubicación. Puedes mover el pin manualmente en el mapa.");
    } else if (rateLimited) {
      if (onGeocoded) onGeocoded("rate_limited");
      if (!silent && onError) onError("El buscador está saturado, intenta de nuevo en unos segundos.");
    } else {
      if (onGeocoded) onGeocoded("error");
      if (!silent && onError) onError("Error al buscar la ubicación");
    }
  };

  const hasAddress = Boolean(values?.street?.trim() && values?.ext_num?.trim());

  const handleSearchAddress = async () => {
    setSearching(true);
    try {
      await geocode(false);
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    if (!geoProcessing) return;
    const hasAddress = values?.street?.trim() && values?.ext_num?.trim();
    if (!hasAddress) {
      if (onGeocoded) onGeocoded("not_found");
      return;
    }
    geocode(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geoProcessing]);

  if (geoProcessing) {
    return (
      <div className={compact ? "mt-1" : "mt-2"}>
        <div className="bg-ate-bg-card border border-ate-border rounded-ate-lg h-[300px] animate-skeleton-pulse flex items-center justify-center">
          <span className="text-ate-xs text-ate-text-hint">Buscando ubicación...</span>
        </div>
      </div>
    );
  }

  const hasMapKey = Boolean(GOOGLE_MAPS_API_KEY && !GOOGLE_MAPS_API_KEY.startsWith("CHANGE_ME"));
  const locked = readOnly || pinLocked;
  const hasCoords = Boolean(toLngLat(values?.latitude, values?.longitude));
  const showPin = hasCoords || !locked;

  return (
    <div className={compact ? "mt-1" : "mt-2"}>
      <div className="flex items-center gap-2 mb-2">
        <h3 className={`font-bold m-0 ${compact ? "text-ate-xs" : "text-ate-sm"} text-ate-text-primary`}>
          Ubicación en el mapa
        </h3>
        {values.latitude && values.longitude && (
          <span className="text-ate-xs text-ate-text-link">✓ ubicación asignada</span>
        )}
      </div>

      <div
        className="relative rounded-ate-md overflow-hidden border border-ate-border"
        style={{ height: compact ? 220 : 300, isolation: "isolate" }}
      >
        {!hasMapKey ? (
          <div className="w-full h-full flex items-center justify-center bg-ate-bg-card text-ate-xs text-ate-text-hint px-4 text-center">
            Configura VITE_GOOGLE_MAPS_API_KEY para ver el mapa
          </div>
        ) : (
          <APIProvider apiKey={GOOGLE_MAPS_API_KEY} libraries={["maps"]}>
            <Map
              mapId=""
              defaultCenter={internalMapCenter || DEFAULT_CENTER}
              defaultZoom={16}
              style={{ height: "100%", width: "100%" }}
              mapTypeControl={false}
              fullscreenControl={false}
              streetViewControl={false}
              disableDefaultUI={locked}
              zoomControl={!locked}
              gestureHandling={locked ? "none" : "greedy"}
              styles={MAP_STYLES}
              onDragstart={locked ? undefined : () => {
                userInteractedRef.current = true;
              }}
              onDragend={locked ? undefined : (ev) => {
                const c = ev.map?.getCenter();
                if (c) handleDragEnd(c.lat(), c.lng());
              }}
              onIdle={locked ? undefined : (ev) => {
                if (!userInteractedRef.current) return;
                userInteractedRef.current = false;
                const c = ev.map?.getCenter();
                if (c) handleDragEnd(c.lat(), c.lng());
              }}
            >
              <CenterController
                center={internalMapCenter}
                onMove={(lat, lng) => onMapCenterChange && onMapCenterChange([lat, lng])}
              />
            </Map>
          </APIProvider>
        )}

        {showPin && (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[9999] pointer-events-none select-none">
            <svg width="20" height="32" viewBox="0 0 20 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="10" cy="10" r="6" fill="#5f5142" />
              <line x1="10" y1="16" x2="10" y2="30" stroke="#5f5142" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
        )}

        <div className="absolute top-3 left-3 z-[9999] flex flex-col gap-2">
          {!locked && onUseGeoLocation && (
            <button
              type="button"
              onClick={onUseGeoLocation}
              disabled={geoLoading}
              className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer select-none disabled:opacity-50 transition-colors shadow-sm border ${
                geoActive
                  ? "bg-ate-text-link border-ate-text-link text-white"
                  : "bg-ate-bg-card border-ate-border text-ate-text-primary hover:bg-ate-bg-badge"
              }`}
              aria-label="Usar mi ubicación"
            >
              {geoLoading ? (
                <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Crosshair size={18} />
              )}
            </button>
          )}

          {!locked && hasAddress && (
            <button
              type="button"
              onClick={handleSearchAddress}
              disabled={searching}
              className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer select-none disabled:opacity-50 transition-colors shadow-sm border bg-ate-bg-card border-ate-border text-ate-text-primary hover:bg-ate-bg-badge"
              aria-label="Buscar dirección en el mapa"
            >
              {searching ? (
                <span className="inline-block w-4 h-4 border-2 border-ate-text-hint border-t-transparent rounded-full animate-spin" />
              ) : (
                <MapPinSearch size={18} />
              )}
            </button>
          )}
        </div>

        {!readOnly && pinLocked && onEditPin && (
          <button
            type="button"
            onClick={onEditPin}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 z-[9999] inline-flex items-center justify-center gap-1.5 ue-touch-target px-4 rounded-ate-pill bg-ate-bg-card border border-ate-border text-ate-text-primary text-ate-xs font-semibold shadow-ate-card"
            aria-label="Editar pin en el mapa"
          >
            <Pencil size={14} /> Editar pin
          </button>
        )}

        {!readOnly && pinEditing && onDoneEditPin && (
          <button
            type="button"
            onClick={onDoneEditPin}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 z-[9999] inline-flex items-center justify-center gap-1.5 ue-touch-target px-4 rounded-ate-pill bg-ate-ink text-white text-ate-xs font-semibold shadow-ate-card"
            aria-label="Terminar edición del pin"
          >
            <Check size={14} /> Listo
          </button>
        )}
      </div>
    </div>
  );
};

export default MapSection;