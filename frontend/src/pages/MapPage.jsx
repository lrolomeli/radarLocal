import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Crosshair, MapPin, ArrowRight } from "lucide-react";
import { useLocation } from "../contexts/LocationContext.jsx";
import { useEffectiveLocation } from "../hooks/useEffectiveLocation.js";
import { storefrontService } from "../services/storefrontService.js";
import HeaderAction from "../components/layout/HeaderAction.jsx";
import BusinessMap from "../components/storefront/BusinessMap.jsx";
import BusinessLogo from "../ui/BusinessLogo.jsx";
import GeoPermissionHelp from "../components/location/GeoPermissionHelp.jsx";

const MapPage = () => {
  const { status, prompt } = useLocation();
  const { location } = useEffectiveLocation();
  const [inRangeOnly, setInRangeOnly] = useState(false);
  const [selected, setSelected] = useState(null);

  const { data: pins, isLoading } = useQuery({
    queryKey: ["storefront", "map", location?.lat, location?.lng, inRangeOnly],
    queryFn: () =>
      storefrontService.mapPins({
        lat: location?.lat,
        lng: location?.lng,
        inRange: inRangeOnly && Boolean(location),
      }),
  });

  return (
    <div className="min-h-screen bg-ate-bg-page flex flex-col">
      <HeaderAction>
        {location ? (
          <button
            type="button"
            onClick={() => setInRangeOnly((v) => !v)}
            className={`ue-touch-target rounded-ate-lg text-ate-xs font-semibold px-3 grid place-items-center border ${
              inRangeOnly
                ? "bg-ate-black text-white border-ate-black"
                : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
            }`}
          >
            En mi rango
          </button>
        ) : (
          <button
            type="button"
            onClick={prompt}
            disabled={status === "requesting"}
            className="ue-touch-target rounded-ate-lg bg-ate-bg-card border border-ate-border text-ate-xs font-semibold text-ate-text-primary px-3 grid place-items-center disabled:opacity-60"
          >
            {status === "requesting" ? "Ubicando…" : "Usar mi ubicación"}
          </button>
        )}
      </HeaderAction>

      <div className="px-4 pt-2">
        {!location && status === "denied" && (
          <>
            <p className="text-ate-2xs text-ate-text-hint mt-0 mb-2">
              No pudimos obtener tu ubicación. El filtro «en mi rango» necesita tu permiso.
            </p>
            <GeoPermissionHelp className="mb-2" />
          </>
        )}
        <div className="relative">
          {isLoading && (
            <div className="absolute inset-0 z-10 grid place-items-center rounded-ate-lg bg-ate-bg-page/60">
              <span className="text-ate-xs text-ate-text-hint">Cargando comercios…</span>
            </div>
          )}
          <BusinessMap
            pins={pins || []}
            userLocation={location}
            center={location}
            selectedId={selected?.id}
            onSelect={setSelected}
            height={430}
          />
        </div>
      </div>

      <div className="flex-1 px-4 pt-4 pb-8">
        {selected ? (
          <Link
            to={`/${selected.slug}`}
            className="flex items-center gap-3 rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 no-underline"
          >
            <BusinessLogo
              logo={selected.logo}
              className="w-11 h-11 rounded-ate-md"
              iconClassName="text-ate-text-hint"
            />
            <span className="flex-1 min-w-0">
              <span className="block text-ate-sm font-semibold text-ate-text-primary truncate">
                {selected.name}
              </span>
              <span className="block text-ate-2xs text-ate-text-hint">
                {selected.is_open ? "Abierto" : "Cerrado"}
                {selected.distance_km !== null ? ` · a ${selected.distance_km} km` : ""}
                {selected.in_range === false ? " · fuera de rango" : ""}
              </span>
            </span>
            <ArrowRight size={16} className="text-ate-text-hint" />
          </Link>
        ) : (
          <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-1">
              {pins?.length ?? 0} comercios en el mapa
            </h2>
            <p className="text-ate-2xs text-ate-text-hint m-0">
              {location
                ? "Toca un pin para ver el negocio. Usa “En mi rango” para filtrar los que entregan en tu zona."
                : "Activa tu ubicación para saber cuáles entregan en tu zona."}            </p>
            {!location && (
              <button
                type="button"
                onClick={prompt}
                className="mt-3 inline-flex items-center gap-1.5 rounded-ate-lg bg-ate-black text-white text-ate-xs font-semibold px-3 py-2"
              >
                <Crosshair size={14} /> Activar ubicación
              </button>
            )}
          </div>
        )}

        {pins?.length === 0 && !isLoading && (
          <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-6 text-center mt-3">
            <MapPin size={22} className="mx-auto mb-2 text-ate-text-hint" />
            <p className="text-ate-sm text-ate-text-secondary m-0">
              {inRangeOnly ? "No hay comercios en tu rango." : "Aún no hay comercios con ubicación."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default MapPage;
