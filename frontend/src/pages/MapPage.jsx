import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MapPin } from "lucide-react";
import { useLocation } from "../contexts/LocationContext.jsx";
import { useEffectiveLocation } from "../hooks/useEffectiveLocation.js";
import { DEFAULT_LOCATION, MAP_FOCUS_RADIUS_KM } from "../config.js";
import { storefrontService } from "../services/storefrontService.js";
import BusinessMap from "../components/storefront/BusinessMap.jsx";
import SelectedBusinessCard from "../components/storefront/SelectedBusinessCard.jsx";
import GeoPermissionHelp from "../components/location/GeoPermissionHelp.jsx";

const MapPage = () => {
  const { status, prompt } = useLocation();
  const { location, isLoading: locationLoading } = useEffectiveLocation();
  const [selected, setSelected] = useState(null);
  const autoPrompted = useRef(false);

  useEffect(() => {
    if (locationLoading || location || autoPrompted.current) return;
    autoPrompted.current = true;
    prompt();
  }, [locationLoading, location, prompt]);

  const { data: pins, isLoading } = useQuery({
    queryKey: ["storefront", "map", location?.lat, location?.lng],
    queryFn: () =>
      storefrontService.mapPins({
        lat: location?.lat,
        lng: location?.lng,
      }),
  });

  return (
    <div className="flex flex-col h-[calc(100dvh-3.5rem)] bg-ate-bg-page">
      {!location && status === "denied" && (
        <div className="shrink-0 px-4 pt-2">
          <p className="text-ate-2xs text-ate-text-hint mt-0 mb-2">
            No pudimos obtener tu ubicación. Activa el permiso para ver comercios cerca de ti.
          </p>
          <GeoPermissionHelp className="mb-2" />
        </div>
      )}

      <div className="relative flex-1 min-h-0">
        {isLoading && (
          <div className="absolute inset-0 z-10 grid place-items-center bg-ate-bg-page/60">
            <span className="text-ate-xs text-ate-text-hint">Cargando comercios…</span>
          </div>
        )}
        <BusinessMap
          pins={pins || []}
          userLocation={location}
          center={location || { lat: DEFAULT_LOCATION.lat, lng: DEFAULT_LOCATION.lng }}
          focusRadiusKm={MAP_FOCUS_RADIUS_KM}
          selectedId={selected?.id}
          onSelect={setSelected}
          height="100%"
          logoPins
          fullBleed
        />

        {selected && (
          <SelectedBusinessCard
            business={selected}
            className="absolute inset-x-4 bottom-24 z-20"
          />
        )}

        {pins?.length === 0 && !isLoading && (
          <div className="absolute inset-x-4 bottom-24 z-20 rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 text-center">
            <MapPin size={24} className="mx-auto mb-2 text-ate-text-hint" />
            <p className="text-ate-sm text-ate-text-secondary m-0">
              Aún no hay comercios con ubicación.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default MapPage;
