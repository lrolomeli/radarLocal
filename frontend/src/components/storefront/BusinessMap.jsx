import { useEffect, useRef } from "react";
import { APIProvider, Map, Marker, useMap } from "@vis.gl/react-google-maps";
import { GOOGLE_MAPS_API_KEY } from "../../config.js";

const DEFAULT_CENTER = { lat: 20.6597, lng: -103.3496 };

const CIRCLE_PATH = 0;

function Recenter({ center }) {
  const map = useMap();
  const prev = useRef(null);
  useEffect(() => {
    if (!center || !map) return;
    if (prev.current && prev.current.lat === center.lat && prev.current.lng === center.lng) return;
    prev.current = center;
    map.panTo(center);
  }, [center, map]);
  return null;
}

const BusinessMap = ({ pins = [], center, userLocation, onSelect, height = 420, selectedId }) => {
  const hasKey = Boolean(GOOGLE_MAPS_API_KEY && !GOOGLE_MAPS_API_KEY.startsWith("CHANGE_ME"));

  if (!hasKey) {
    return (
      <div
        className="grid place-items-center rounded-ate-lg border border-dashed border-ate-border bg-ate-bg-badge px-6 text-center"
        style={{ height }}
      >
        <p className="text-ate-xs text-ate-text-hint m-0">
          Configura <code>VITE_GOOGLE_MAPS_API_KEY</code> para ver el mapa de comercios.
        </p>
      </div>
    );
  }

  const initialCenter = center || (pins[0] ? { lat: pins[0].lat, lng: pins[0].lng } : DEFAULT_CENTER);

  return (
    <div className="rounded-ate-lg overflow-hidden border border-ate-border" style={{ height, isolation: "isolate" }}>
      <APIProvider apiKey={GOOGLE_MAPS_API_KEY} libraries={["maps"]}>
        <Map
          mapId=""
          defaultCenter={initialCenter}
          defaultZoom={13}
          style={{ width: "100%", height: "100%" }}
          mapTypeControl={false}
          fullscreenControl={false}
          streetViewControl={false}
          gestureHandling="greedy"
        >
          <Recenter center={center || (userLocation ? { lat: userLocation.lat, lng: userLocation.lng } : null)} />
          {userLocation && (
            <Marker
              position={{ lat: userLocation.lat, lng: userLocation.lng }}
              icon={{
                path: CIRCLE_PATH,
                scale: 7,
                fillColor: "#2f6fed",
                fillOpacity: 1,
                strokeColor: "#ffffff",
                strokeWeight: 2,
              }}
            />
          )}
          {pins.map((pin) => (
            <Marker
              key={pin.id}
              position={{ lat: pin.lat, lng: pin.lng }}
              title={pin.name}
              opacity={pin.is_open ? 1 : 0.6}
              icon={{
                path: CIRCLE_PATH,
                scale: selectedId === pin.id ? 9 : 7,
                fillColor: pin.in_range === false ? "#b0b0b0" : pin.is_open ? "#0f9d58" : "#555555",
                fillOpacity: 1,
                strokeColor: "#ffffff",
                strokeWeight: 2,
              }}
              onClick={() => onSelect?.(pin)}
            />
          ))}
        </Map>
      </APIProvider>
    </div>
  );
};

export default BusinessMap;
