import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search, MapPin, Store, Crosshair, ChevronRight } from "lucide-react";
import { useLocation } from "../contexts/LocationContext.jsx";
import { useEffectiveLocation } from "../hooks/useEffectiveLocation.js";
import { storefrontService } from "../services/storefrontService.js";
import { BUSINESS_CATEGORIES } from "../utils/businessCategories.js";
import BusinessCard from "../components/storefront/BusinessCard.jsx";
import GeoPermissionHelp from "../components/location/GeoPermissionHelp.jsx";
import EmptyState from "../ui/EmptyState.jsx";

const pillClass = (active) =>
  `shrink-0 px-3 py-1.5 rounded-ate-pill text-ate-2xs font-semibold border ${
    active
      ? "bg-ate-ink text-white border-ate-black"
      : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
  }`;

const DirectoryPage = () => {
  const { status, prompt } = useLocation();
  const { location } = useEffectiveLocation();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [activeCategory, setActiveCategory] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: businesses, isLoading } = useQuery({
    queryKey: ["storefront", "directory", location?.lat, location?.lng],
    queryFn: () => storefrontService.directory({ lat: location?.lat, lng: location?.lng }),
  });

  const presentCategories = BUSINESS_CATEGORIES.filter((category) =>
    (businesses || []).some((business) => business.category === category.key)
  );

  const term = debounced.trim().toLowerCase();
  const filtered = (businesses || []).filter((business) => {
    if (activeCategory && business.category !== activeCategory) return false;
    if (term && !business.name.toLowerCase().includes(term)) return false;
    return true;
  });

  return (
    <main className="px-4 pt-4 pb-10 animate-fade-slide-up">
      <div className="relative mb-3">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ate-text-hint" />
        <input
          className="w-full h-12 pl-9 pr-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong"
          placeholder="Buscar negocio…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {(presentCategories.length > 0 || activeCategory) && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 mb-4 -mx-4 px-4">
          <button type="button" onClick={() => setActiveCategory(null)} className={pillClass(!activeCategory)}>
            Todas
          </button>
          {presentCategories.map((category) => (
            <button
              key={category.key}
              type="button"
              onClick={() => setActiveCategory(category.key)}
              className={pillClass(activeCategory === category.key)}
            >
              {category.label}
            </button>
          ))}
        </div>
      )}

      <section className="mb-5">
        {location ? (
          <div className="flex items-center gap-2 rounded-ate-lg bg-ate-bg-badge border border-ate-border px-3 py-2.5">
            <Crosshair size={14} className="text-ate-green shrink-0" />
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
            onClick={prompt}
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
        {status === "denied" && <GeoPermissionHelp className="mt-2" />}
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
      ) : filtered.length ? (
        <ul className="list-none p-0 m-0 space-y-3">
          {filtered.map((business) => (
            <li key={business.id}>
              <BusinessCard business={business} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={Store}
          title={term || activeCategory ? "Sin resultados." : "Todavía no hay negocios disponibles."}
          description={
            term || activeCategory
              ? "Prueba con otro término o quita el filtro de categoría."
              : "Los comercios publicados aparecerán aquí."
          }
        />
      )}
    </main>
  );
};

export default DirectoryPage;
