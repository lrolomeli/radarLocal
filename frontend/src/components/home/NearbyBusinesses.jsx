import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { Crosshair, MapPin, Store } from "lucide-react";
import { DEFAULT_LOCATION, HAS_GOOGLE_MAPS, MAP_FOCUS_RADIUS_KM } from "../../config.js";
import BusinessLogo from "../../ui/BusinessLogo.jsx";
import BusinessLogoGrid from "../storefront/BusinessLogoGrid.jsx";
import SelectedBusinessCard from "../storefront/SelectedBusinessCard.jsx";
import EmptyState from "../../ui/EmptyState.jsx";

const BusinessMap = lazy(() => import("../storefront/BusinessMap.jsx"));

const statusLine = (business) => {
  const parts = [business.is_open ? "Abierto" : "Cerrado"];
  if (business.distance_km !== null && business.distance_km !== undefined) {
    parts.push(`a ${business.distance_km} km`);
  }
  return parts.join(" · ");
};

const secondaryLinkClass =
  "inline-flex items-center shrink-0 whitespace-nowrap rounded-ate-pill border border-ate-border bg-ate-bg-card px-3 py-1.5 text-ate-2xs font-semibold text-ate-text-link no-underline hover:bg-ate-bg-badge";

const MapSkeleton = ({ height = 230 }) => (
  <div
    className="rounded-ate-lg bg-ate-bg-badge border border-ate-border animate-skeleton-pulse"
    style={{ height }}
  />
);

const NearbyBusinesses = ({
  businesses = [],
  isLoading = false,
  location = null,
  selected = null,
  onSelect,
  onLocate,
}) => {
  const pins = businesses
    .filter(
      (business) =>
        business.lat !== null &&
        business.lat !== undefined &&
        business.lng !== null &&
        business.lng !== undefined
    )
    .slice(0, 30);
  const center = location
    ? { lat: Number(location.lat), lng: Number(location.lng) }
    : { lat: DEFAULT_LOCATION.lat, lng: DEFAULT_LOCATION.lng };
  const hasLocation = Boolean(location);

  return (
    <section className="px-4 pb-6">
      <div className="flex items-center justify-between gap-3 mb-2">
        <h2 className="text-ate-lg font-bold text-ate-text-primary m-0">
          {hasLocation ? "Cerca de ti" : "Negocios"}
        </h2>
        <Link to="/mapa" className={secondaryLinkClass}>
          Ver mapa completo
        </Link>
      </div>
      {!hasLocation && (
        <p className="text-ate-2xs text-ate-text-hint m-0 mb-3">
          Activa tu ubicación para ordenarlos por cercanía.
        </p>
      )}

      <div className="relative">
        {isLoading ? (
          <MapSkeleton />
        ) : HAS_GOOGLE_MAPS && pins.length > 0 ? (
          <Suspense fallback={<MapSkeleton />}>
            <BusinessMap
              pins={pins}
              center={center}
              userLocation={location}
              selectedId={selected?.id}
              onSelect={onSelect}
              height={230}
              logoPins
              preview
              focusRadiusKm={MAP_FOCUS_RADIUS_KM}
            />
          </Suspense>
        ) : businesses.length > 0 ? (
          <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3">
            <BusinessLogoGrid businesses={businesses} />
          </div>
        ) : (
          <div
            className="grid place-items-center rounded-ate-lg border border-dashed border-ate-border bg-ate-bg-card px-6 text-center"
            style={{ height: 230 }}
          >
            <p className="text-ate-sm text-ate-text-secondary m-0">
              Todavía no hay negocios publicados.
            </p>
          </div>
        )}

        {onLocate && (
          <button
            type="button"
            onClick={onLocate}
            aria-label={hasLocation ? "Cambiar ubicación" : "Ver negocios cerca de mí"}
            title={hasLocation ? "Cambiar ubicación" : "Ver negocios cerca de mí"}
            className="absolute top-2 right-2 z-10 grid place-items-center ue-touch-target rounded-ate-full bg-ate-ink text-ate-white shadow-md hover:bg-ate-ink/90"
          >
            {hasLocation ? <MapPin size={18} /> : <Crosshair size={18} />}
          </button>
        )}

        {selected ? (
          <SelectedBusinessCard business={selected} className="mt-3" />
        ) : (
          <p className="flex items-center gap-1.5 text-ate-2xs text-ate-text-hint m-0 mt-2">
            <MapPin size={14} /> Toca un pin para ver el negocio.
          </p>
        )}

        <div className="flex justify-end mt-1">
          <Link to="/negocios" className={secondaryLinkClass}>
            Ver todos los negocios
          </Link>
        </div>
      </div>

      <ul className="list-none p-0 m-0 mt-3 flex gap-3 overflow-x-auto pb-1 -mx-4 px-4 snap-x">
        {isLoading
          ? [0, 1, 2, 3].map((index) => (
              <li
                key={index}
                className="shrink-0 w-[9.5rem] rounded-ate-lg bg-ate-bg-card border border-ate-border overflow-hidden animate-skeleton-pulse"
              >
                <span className="block h-16 bg-ate-bg-badge" />
                <span className="block p-3">
                  <span className="block w-12 h-12 rounded-ate-full bg-ate-bg-badge" />
                  <span className="block h-3 w-3/4 rounded-ate-sm bg-ate-bg-badge mt-2" />
                  <span className="block h-2.5 w-1/2 rounded-ate-sm bg-ate-bg-badge mt-1.5" />
                </span>
              </li>
            ))
          : businesses.slice(0, 10).map((business) => (
              <li key={business.id} className="shrink-0 w-[9.5rem] snap-start">
                <Link
                  to={`/${business.slug}`}
                  className="flex h-full flex-col rounded-ate-lg bg-ate-bg-card border border-ate-border overflow-hidden no-underline"
                >
                  <span className="block h-16 shrink-0 bg-ate-bg-badge">
                    {business.banner ? (
                      <img
                        src={business.banner}
                        alt=""
                        loading="lazy"
                        className="w-full h-full object-cover"
                       decoding="async" />
                    ) : (
                      <span className="grid place-items-center h-full text-ate-text-hint">
                        <Store size={24} />
                      </span>
                    )}
                  </span>
                  <div className="p-3 flex flex-col flex-1">
                    <BusinessLogo
                      logo={business.logo}
                      className="w-12 h-12 rounded-ate-full bg-ate-bg-card border border-ate-border p-2"
                      fallbackBg={false}
                      iconClassName="text-ate-text-hint"
                      iconSize={20}
                    />
                    <span className="block text-ate-xs font-semibold text-ate-text-primary truncate mt-2">
                      {business.name}
                    </span>
                    <span className="block text-ate-2xs text-ate-text-hint truncate">
                      {statusLine(business)}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
      </ul>

      {!isLoading && businesses.length === 0 && (
        <EmptyState
          icon={Store}
          title={hasLocation ? "No hay negocios cerca por ahora." : "Todavía no hay negocios publicados."}
          description="En cuanto se sumen comercios de tu zona aparecerán aquí."
          className="mt-3"
        />
      )}
    </section>
  );
};

export default NearbyBusinesses;
