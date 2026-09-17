import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Store, Crosshair, Sparkles, ChevronRight } from "lucide-react";
import { useUserLocation } from "../hooks/useUserLocation.js";
import { storefrontService } from "../services/storefrontService.js";
import { formatPrice } from "../utils/units.js";
import BusinessLogoGrid from "../components/storefront/BusinessLogoGrid.jsx";

const FeaturedCard = ({ item }) => (
  <Link
    to={`/${item.business_slug}`}
    className="shrink-0 w-40 rounded-ate-lg bg-ate-bg-card border border-ate-border overflow-hidden no-underline"
  >
    <div className="h-24 bg-ate-bg-badge">
      {item.image ? (
        <img src={item.image} alt="" className="w-full h-full object-cover" loading="lazy" />
      ) : (
        <span className="grid place-items-center h-full text-ate-text-hint text-ate-2xs">sin foto</span>
      )}
    </div>
    <div className="p-2.5">
      <span className="block text-ate-xs font-semibold text-ate-text-primary line-clamp-2 leading-tight">
        {item.name}
      </span>
      <span className="block text-ate-sm font-bold text-ate-text-primary mt-1">
        {formatPrice(item.price)}
        {item.unit_short && (
          <span className="text-ate-2xs font-medium text-ate-text-hint"> /{item.unit_short}</span>
        )}
      </span>
      <span className="flex items-center gap-1 mt-1 text-ate-2xs text-ate-text-hint truncate">
        <Store size={11} /> {item.business_name}
      </span>
    </div>
  </Link>
);

const HomePage = () => {
  const { location, status, request } = useUserLocation();

  const { data: businesses, isLoading } = useQuery({
    queryKey: ["storefront", "directory", location?.lat, location?.lng],
    queryFn: () => storefrontService.directory({ lat: location?.lat, lng: location?.lng }),
  });

  const { data: featured } = useQuery({
    queryKey: ["storefront", "featured"],
    queryFn: () => storefrontService.featured(12),
  });

  return (
    <div className="min-h-screen bg-ate-bg-page pb-10">
      <main className="px-4 animate-fade-slide-up">
        <section className="pt-3 pb-4">
          <h1 className="text-ate-2xl font-bold text-ate-text-primary leading-tight m-0">
            Compra local,<br />te lo llevamos.
          </h1>
          <p className="text-ate-sm text-ate-text-secondary mt-1.5 mb-0">
            Tiendas, frutas, abarrotes y más cerca de tu casa.
          </p>
        </section>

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

        {featured?.length > 0 && (
          <section className="mb-6">
            <h2 className="flex items-center gap-1.5 text-ate-sm font-bold text-ate-text-primary m-0 mb-3">
              <Sparkles size={15} /> Destacados
            </h2>
            <div className="flex gap-3 overflow-x-auto pb-1 -mx-4 px-4">
              {featured.map((item) => (
                <FeaturedCard key={`${item.business_id}-${item.id}`} item={item} />
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-3">Negocios</h2>
          {isLoading ? (
            <div className="grid grid-cols-7 gap-x-2 gap-y-3">
              {Array.from({ length: 14 }).map((_, i) => (
                <div
                  key={i}
                  className="aspect-square rounded-ate-md bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
                />
              ))}
            </div>
          ) : (
            <BusinessLogoGrid businesses={businesses || []} />
          )}
        </section>
      </main>
    </div>
  );
};

export default HomePage;
