import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useAddProductToCart } from "../hooks/useAddProductToCart.js";
import { useEffectiveLocation } from "../hooks/useEffectiveLocation.js";
import { useOrderEvents } from "../hooks/useOrderEvents.js";
import { storefrontService } from "../services/storefrontService.js";
import { orderService } from "../services/orderService.js";
import { ACTIVE_ORDER_STATUSES } from "../utils/orders.js";
import BusinessLogoGrid from "../components/storefront/BusinessLogoGrid.jsx";
import BusinessCarousel from "../components/storefront/BusinessCarousel.jsx";
import ProductStack from "../components/storefront/ProductStack.jsx";
import ProductSearchModal from "../components/storefront/ProductSearchModal.jsx";
import OrderTrackingCard from "../components/orders/OrderTrackingCard.jsx";

const HomePage = () => {
  const { location } = useEffectiveLocation();
  const { isLoggedIn } = useAuth();
  const { addToCart } = useAddProductToCart();
  const [searchOpen, setSearchOpen] = useState(false);

  useOrderEvents({ enabled: isLoggedIn });

  const { data: orders } = useQuery({
    queryKey: ["orders", "mine"],
    queryFn: () => orderService.mine(),
    enabled: isLoggedIn,
    refetchInterval: 15000,
  });

  const activeOrders = (orders || []).filter((order) => ACTIVE_ORDER_STATUSES.includes(order.status));

  const { data: businesses, isLoading } = useQuery({
    queryKey: ["storefront", "directory", location?.lat, location?.lng],
    queryFn: () => storefrontService.directory({ lat: location?.lat, lng: location?.lng, inRange: true }),
  });

  const { data: stacks } = useQuery({
    queryKey: ["storefront", "product-stacks", location?.lat, location?.lng],
    queryFn: () => storefrontService.productStacks({ lat: location?.lat, lng: location?.lng, inRange: true }),
  });

  const { data: nearBusinesses, isLoading: isNearLoading } = useQuery({
    queryKey: ["storefront", "directory-near", location?.lat, location?.lng],
    queryFn: () => storefrontService.directory({ lat: location?.lat, lng: location?.lng }),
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

        {(isNearLoading || nearBusinesses?.length > 0) && (
          <section className="mb-6">
            <BusinessCarousel
              businesses={nearBusinesses || []}
              isLoading={isNearLoading}
              pad={4}
              renderLink={(business, content) => (
                <Link
                  to={`/${business.slug}`}
                  aria-label={business.name}
                  className="block no-underline"
                >
                  {content}
                </Link>
              )}
            />
          </section>
        )}

        {isLoggedIn && activeOrders.length > 0 && (
          <section className="mb-6">
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-3">
              Tus pedidos en curso
            </h2>
            {activeOrders.map((order) => (
              <OrderTrackingCard key={order.id} order={order} to={`/mis-ordenes/${order.id}`} />
            ))}
          </section>
        )}

        <section className="mb-6">
          <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-3">Negocios</h2>
          {isLoading ? (
            <div className="grid grid-cols-4 gap-x-3 gap-y-3">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="aspect-square rounded-ate-full bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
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
