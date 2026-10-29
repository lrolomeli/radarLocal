import { useEffect, useRef, useState } from "react";
import {
  APIProvider,
  APILoadingStatus,
  Map as GoogleMap,
  Marker,
  useApiLoadingStatus,
  useMap,
} from "@vis.gl/react-google-maps";
import { GOOGLE_MAPS_API_KEY, HAS_GOOGLE_MAPS } from "../../config.js";

const DEFAULT_CENTER = { lat: 20.6597, lng: -103.3496 };

const CIRCLE_PATH = 0;

const MAP_COLORS = {
  open: "#2e7d32",
  closed: "#6b6b6b",
  card: "#fffcf8",
  user: "#2f6fed",
  white: "#ffffff",
};

const logoIconCache = new Map();

const absoluteLogoUrl = (logo) => {
  if (!logo) return null;
  try {
    return new URL(logo, window.location.origin).href;
  } catch {
    return null;
  }
};

const LOGO_ICON_SIZE = 160;
const LOGO_MARKER_SIZES = { open: 54, closed: 48, selected: 64 };

const circularLogoIcon = (url) => {
  if (!url) return Promise.resolve(null);
  const cached = logoIconCache.get(url);
  if (cached) return cached;

  const promise = new Promise((resolve, reject) => {
    const image = new window.Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  })
    .then((image) => {
      const canvas = document.createElement("canvas");
      canvas.width = LOGO_ICON_SIZE;
      canvas.height = LOGO_ICON_SIZE;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      const radius = LOGO_ICON_SIZE / 2;
      ctx.save();
      ctx.beginPath();
      ctx.arc(radius, radius, radius, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = MAP_COLORS.card;
      ctx.fillRect(0, 0, LOGO_ICON_SIZE, LOGO_ICON_SIZE);

      const scale = Math.min(LOGO_ICON_SIZE / image.width, LOGO_ICON_SIZE / image.height);
      const width = image.width * scale;
      const height = image.height * scale;
      ctx.drawImage(image, (LOGO_ICON_SIZE - width) / 2, (LOGO_ICON_SIZE - height) / 2, width, height);
      ctx.restore();

      return canvas.toDataURL("image/png");
    })
    .catch(() => null);

  logoIconCache.set(url, promise);
  return promise;
};

const logoMarkerIcon = (pin, selected, circularUrl) => {
  if (!window.google?.maps || !circularUrl) return null;
  const size = selected
    ? LOGO_MARKER_SIZES.selected
    : pin.is_open
      ? LOGO_MARKER_SIZES.open
      : LOGO_MARKER_SIZES.closed;
  return {
    url: circularUrl,
    scaledSize: new window.google.maps.Size(size, size),
    anchor: new window.google.maps.Point(size / 2, size / 2),
  };
};

const pinIcon = (pin, selected) => ({
  path: CIRCLE_PATH,
  scale: selected ? 9 : 7,
  fillColor: pin.is_open ? MAP_COLORS.open : MAP_COLORS.closed,
  fillOpacity: 1,
  strokeColor: MAP_COLORS.white,
  strokeWeight: 2,
});

function Recenter({ center, zoom = 13 }) {
  const map = useMap();
  const prev = useRef(null);
  useEffect(() => {
    if (!center || !map) return;
    if (prev.current && prev.current.lat === center.lat && prev.current.lng === center.lng) return;
    prev.current = center;
    map.panTo(center);
    map.setZoom(zoom);
  }, [center, map, zoom]);
  return null;
}

function FitPins({ pins }) {
  const map = useMap();
  const prev = useRef(null);
  useEffect(() => {
    if (!map || !pins.length || !window.google?.maps) return;
    const key = pins.map((pin) => `${pin.lat},${pin.lng}`).join("|");
    if (prev.current === key) return;
    prev.current = key;
    const bounds = new window.google.maps.LatLngBounds();
    pins.forEach((pin) => bounds.extend({ lat: Number(pin.lat), lng: Number(pin.lng) }));
    map.fitBounds(bounds, { top: 30, right: 30, bottom: 30, left: 30 });
    if (pins.length === 1) map.setZoom(15);
  }, [map, pins]);
  return null;
}

const METERS_PER_PIXEL_AT_ZOOM_0 = 156543.03392;

const radiusZoom = (center, radiusKm, sizePx) => {
  const metersPerPixel = (radiusKm * 2 * 1000) / sizePx;
  return Math.log2(
    (METERS_PER_PIXEL_AT_ZOOM_0 * Math.cos((center.lat * Math.PI) / 180)) / metersPerPixel
  );
};

function FitRadius({ center, radiusKm }) {
  const map = useMap();
  const prev = useRef(null);
  useEffect(() => {
    if (!map || !center || !radiusKm) return undefined;
    const key = `${center.lat},${center.lng},${radiusKm}`;
    if (prev.current === key) return undefined;

    let frame = 0;
    let attempts = 0;

    const apply = () => {
      const div = map.getDiv();
      const size = Math.min(div?.clientWidth || 0, div?.clientHeight || 0);
      if (!size) {
        if (attempts++ < 30) frame = window.requestAnimationFrame(apply);
        return;
      }
      prev.current = key;
      map.moveCamera({
        center: { lat: center.lat, lng: center.lng },
        zoom: radiusZoom(center, radiusKm, size),
      });
    };

    apply();
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [center, map, radiusKm]);
  return null;
}

const MapContent = ({
  pins,
  center,
  userLocation,
  onSelect,
  selectedId,
  logoPins,
  preview,
  fitPins,
  focusRadiusKm,
}) => {
  const status = useApiLoadingStatus();
  const logoKey = logoPins
    ? [...new Set(pins.map((pin) => absoluteLogoUrl(pin.logo)).filter(Boolean))].join("|")
    : "";
  const [logoIcons, setLogoIcons] = useState({});

  useEffect(() => {
    if (!logoKey) return undefined;
    let active = true;
    const urls = logoKey.split("|");
    Promise.all(urls.map((url) => circularLogoIcon(url))).then((icons) => {
      if (!active) return;
      setLogoIcons((current) => {
        const next = { ...current };
        let changed = false;
        urls.forEach((url, index) => {
          const icon = icons[index];
          if (icon && next[url] !== icon) {
            next[url] = icon;
            changed = true;
          }
        });
        return changed ? next : current;
      });
    });
    return () => {
      active = false;
    };
  }, [logoKey]);

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div
        className="grid place-items-center bg-ate-bg-badge px-6 text-center"
        style={{ width: "100%", height: "100%" }}
      >
        <p className="text-ate-xs text-ate-text-hint m-0">
          No pudimos cargar el mapa. Revisa la API key de Google Maps.
        </p>
      </div>
    );
  }

  if (status !== APILoadingStatus.LOADED) {
    return (
      <div
        className="bg-ate-bg-badge animate-skeleton-pulse"
        style={{ width: "100%", height: "100%" }}
      />
    );
  }

  const initialCenter = center || (pins[0] ? { lat: pins[0].lat, lng: pins[0].lng } : DEFAULT_CENTER);
  const orderedPins = [...pins].sort((a, b) => {
    if (a.id === selectedId) return 1;
    if (b.id === selectedId) return -1;
    return 0;
  });

  return (
    <GoogleMap
      mapId=""
      defaultCenter={initialCenter}
      defaultZoom={focusRadiusKm ? 15 : 13}
      style={{ width: "100%", height: "100%" }}
      mapTypeControl={false}
      fullscreenControl={false}
      streetViewControl={false}
      zoomControl={!preview}
      gestureHandling={preview ? "cooperative" : "greedy"}
    >
      {focusRadiusKm ? (
        <FitRadius center={center} radiusKm={focusRadiusKm} />
      ) : fitPins ? (
        <FitPins pins={pins} />
      ) : (
        <Recenter center={center || (userLocation ? { lat: userLocation.lat, lng: userLocation.lng } : null)} />
      )}
      {userLocation && (
        <Marker
          position={{ lat: userLocation.lat, lng: userLocation.lng }}
          zIndex={30}
          icon={{
            path: CIRCLE_PATH,
            scale: 7,
            fillColor: MAP_COLORS.user,
            fillOpacity: 1,
            strokeColor: MAP_COLORS.white,
            strokeWeight: 2,
          }}
        />
      )}
      {orderedPins.map((pin) => {
        const selected = selectedId === pin.id;
        const circularUrl = logoPins ? logoIcons[absoluteLogoUrl(pin.logo)] : null;
        const logoIcon = logoPins ? logoMarkerIcon(pin, selected, circularUrl) : null;
        return (
          <Marker
            key={pin.id}
            position={{ lat: pin.lat, lng: pin.lng }}
            title={pin.name}
            zIndex={selected ? 21 : 10}
            opacity={pin.is_open ? 1 : 0.65}
            icon={logoIcon || pinIcon(pin, selected)}
            onClick={() => onSelect?.(pin)}
          />
        );
      })}
    </GoogleMap>
  );
};

const BusinessMap = ({
  pins = [],
  center,
  userLocation,
  onSelect,
  height = 420,
  selectedId,
  logoPins = false,
  preview = false,
  fitPins = false,
  focusRadiusKm = null,
  fullBleed = false,
}) => {
  if (!HAS_GOOGLE_MAPS) {
    return (
      <div
        className={`grid place-items-center bg-ate-bg-badge px-6 text-center ${
          fullBleed ? "" : "rounded-ate-lg border border-dashed border-ate-border"
        }`}
        style={{ height }}
      >
        <p className="text-ate-xs text-ate-text-hint m-0">
          Configura <code>VITE_GOOGLE_MAPS_API_KEY</code> para ver el mapa de comercios.
        </p>
      </div>
    );
  }

  return (
    <div
      className={fullBleed ? "overflow-hidden" : "rounded-ate-lg overflow-hidden border border-ate-border"}
      style={{ height, isolation: "isolate" }}
    >
      <APIProvider apiKey={GOOGLE_MAPS_API_KEY} libraries={["maps"]}>
        <MapContent
          pins={pins}
          center={center}
          userLocation={userLocation}
          onSelect={onSelect}
          selectedId={selectedId}
          logoPins={logoPins}
          preview={preview}
          fitPins={fitPins}
          focusRadiusKm={focusRadiusKm}
        />
      </APIProvider>
    </div>
  );
};

export default BusinessMap;
