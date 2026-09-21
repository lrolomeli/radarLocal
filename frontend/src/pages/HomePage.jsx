import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useLocation } from "../contexts/LocationContext.jsx";
import { useAddProductToCart } from "../hooks/useAddProductToCart.js";
import { storefrontService } from "../services/storefrontService.js";
import BusinessLogoGrid from "../components/storefront/BusinessLogoGrid.jsx";
import ProductStack from "../components/storefront/ProductStack.jsx";
import ProductSearchModal from "../components/storefront/ProductSearchModal.jsx";

const HomePage = () => {
  const { location } = useLocation();
  const { addToCart, pending: addingToCart } = useAddProductToCart();
  const [searchOpen, setSearchOpen] = useState(false);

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
            Encuentra lo que buscas.
          </h1>
          <p className="text-ate-sm text-ate-text-secondary mt-1.5 mb-3">
            Tiendas, frutas, abarrotes y más cerca de tu casa.
          </p>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="w-full flex items-center gap-2 h-12 px-4 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-hint text-left"
          >
            <Search size={16} className="shrink-0" /> Buscar productos…
          </button>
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

      <ProductSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
};

export default HomePage;
