import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Crosshair, ChevronRight } from "lucide-react";
import { useLocation } from "../contexts/LocationContext.jsx";
import { useAddProductToCart } from "../hooks/useAddProductToCart.js";
import { storefrontService } from "../services/storefrontService.js";
import BusinessLogoGrid from "../components/storefront/BusinessLogoGrid.jsx";
import ProductStack from "../components/storefront/ProductStack.jsx";

const HomePage = () => {
  const { location, status, request } = useLocation();
  const { addToCart, pending: addingToCart } = useAddProductToCart();

  const { data: businesses, isLoading } = useQuery({
    queryKey: ["storefront", "directory", location?.lat, location?.lng],
    queryFn: () => storefrontService.directory({ lat: location?.lat, lng: location?.lng, inRange: true }),
  });

  const { data: stacks } = useQuery({
    queryKey: ["storefront", "product-stacks", location?.lat, location?.lng],
    queryFn: () => storefrontService.productStacks({ lat: location?.lat, lng: location?.lng, inRange: true }),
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

        <section className="mb-6">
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

        {stacks?.length > 0 && (
          <section>
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-3">Productos</h2>
            {stacks.map((stack) => (
              <ProductStack
                key={stack.business.id}
                stack={stack}
                onAdd={addToCart}
                adding={addingToCart}
              />
            ))}
          </section>
        )}
      </main>
    </div>
  );
};

export default HomePage;
