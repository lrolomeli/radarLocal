import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search, MapPin, Store, Crosshair, ChevronRight } from "lucide-react";
import { useUserLocation } from "../hooks/useUserLocation.js";
import { storefrontService } from "../services/storefrontService.js";
import BusinessCard from "../components/storefront/BusinessCard.jsx";

const DirectoryPage = () => {
  const { location, status, request } = useUserLocation();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: businesses, isLoading } = useQuery({
    queryKey: ["storefront", "directory", location?.lat, location?.lng, debounced],
    queryFn: () =>
      storefrontService.directory({
        lat: location?.lat,
        lng: location?.lng,
        search: debounced,
      }),
  });

  return (
    <main className="px-4 pt-4 pb-10 animate-fade-slide-up">
      <div className="relative mb-4">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ate-text-hint" />
        <input
          className="w-full h-12 pl-9 pr-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong"
          placeholder="Buscar negocio…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <section className="mb-5">
        {location ? (
          <div className="flex items-center gap-2 rounded-ate-lg bg-ate-bg-badge border border-ate-border px-3 py-2.5">
            <Crosshair size={15} className="text-ate-green shrink-0" />
            <span className="flex-1 text-ate-xs text-ate-text-secondary">
              Mostrando negocios cerca de ti
            </span>
            <Link to="/mapa" className="text-ate-xs font-semibold text-ate-text-link no-underline">
              Ver mapa
            </Link>
          </div>
        ) : (
          <button
            type="button"
            onClick={request}
            disabled={status === "requesting"}
            className="w-full flex items-center gap-2 rounded-ate-lg bg-ate-bg-card border border-ate-border px-3 py-3 text-left disabled:opacity-60"
          >
            <MapPin size={16} className="text-ate-black shrink-0" />
            <span className="flex-1">
              <span className="block text-ate-xs font-semibold text-ate-text-primary">
                Activa tu ubicación
              </span>
              <span className="block text-ate-2xs text-ate-text-hint">
                {status === "denied"
                  ? "No pudimos obtener tu ubicación. Puedes ver todos los negocios."
                  : "Para mostrarte los negocios dentro de tu rango de entrega."}
              </span>
            </span>
            <ChevronRight size={16} className="text-ate-text-hint" />
          </button>
        )}
      </section>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-44 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
            />
          ))}
        </div>
      ) : businesses?.length ? (
        <ul className="list-none p-0 m-0 space-y-3">
          {businesses.map((business) => (
            <li key={business.id}>
              <BusinessCard business={business} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-8 text-center">
          <Store className="mx-auto mb-2 text-ate-text-hint" size={26} />
          <p className="text-ate-sm text-ate-text-secondary m-0">
            {debounced ? "Sin resultados." : "Todavía no hay negocios disponibles."}
          </p>
        </div>
      )}
    </main>
  );
};

export default DirectoryPage;
