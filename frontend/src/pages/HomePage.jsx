import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useLocation as useGeoLocation } from "../contexts/LocationContext.jsx";
import { useAddProductToCart } from "../hooks/useAddProductToCart.js";
import { useEffectiveLocation } from "../hooks/useEffectiveLocation.js";
import { useOrderEvents } from "../hooks/useOrderEvents.js";
import { storefrontService } from "../services/storefrontService.js";
import { orderService } from "../services/orderService.js";
import { ACTIVE_ORDER_STATUSES } from "../utils/orders.js";
import HomeHero from "../components/home/HomeHero.jsx";
import LateNightStoreModal from "../components/home/LateNightStoreModal.jsx";
import NearbyBusinesses from "../components/home/NearbyBusinesses.jsx";
import BusinessRequestNotice from "../components/home/BusinessRequestNotice.jsx";
import BrandSteps from "../components/home/BrandSteps.jsx";
import BrandVision from "../components/brand/BrandVision.jsx";
import BusinessCTA from "../components/home/BusinessCTA.jsx";
import BrandPillars from "../components/brand/BrandPillars.jsx";
import BrandPromise from "../components/brand/BrandPromise.jsx";
import BrandFooter from "../components/brand/BrandFooter.jsx";
import ProductStack from "../components/storefront/ProductStack.jsx";
import ProductSearchModal from "../components/storefront/ProductSearchModal.jsx";
import OrderTrackingCard from "../components/orders/OrderTrackingCard.jsx";
import GeoPermissionHelp from "../components/location/GeoPermissionHelp.jsx";

const HomePage = () => {
  const { status, prompt } = useGeoLocation();
  const { location: effectiveLocation } = useEffectiveLocation();
  const { isLoggedIn, user } = useAuth();
  const { addToCart } = useAddProductToCart();
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedBusiness, setSelectedBusiness] = useState(null);
  const [locationOverride, setLocationOverride] = useState(null);

  const location = locationOverride || effectiveLocation;
  const hasLocation = Boolean(location);

  const handleLocate = async () => {
    const next = await prompt();
    if (next) setLocationOverride(next);
  };

  useOrderEvents({ enabled: isLoggedIn });

  useEffect(() => {
    setSelectedBusiness(null);
  }, [location?.lat, location?.lng]);

  useEffect(() => {
    setLocationOverride(null);
  }, [isLoggedIn]);

  const { data: orders } = useQuery({
    queryKey: ["orders", "mine"],
    queryFn: () => orderService.mine(),
    enabled: isLoggedIn,
    refetchInterval: 15000,
  });

  const activeOrders = (orders || []).filter((order) => ACTIVE_ORDER_STATUSES.includes(order.status));

  const { data: businesses, isLoading: loadingBusinesses } = useQuery({
    queryKey: ["storefront", "home", location?.lat, location?.lng],
    queryFn: () =>
      storefrontService.directory({ lat: location?.lat, lng: location?.lng, home: true }),
  });

  const { data: stacks } = useQuery({
    queryKey: ["storefront", "product-stacks", location?.lat, location?.lng],
    queryFn: () =>
      storefrontService.productStacks({
        lat: location?.lat,
        lng: location?.lng,
      }),
  });

  return (
    <div className="min-h-screen bg-ate-bg-page pb-10">
      <main className="animate-fade-slide-up">
        <HomeHero
          isLoggedIn={isLoggedIn}
          firstName={user?.first_name}
          hasActiveOrders={activeOrders.length > 0}
        />

        {isLoggedIn && activeOrders.length > 0 && (
          <section className="px-4 mb-6">
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-3">
              Tus pedidos en curso
            </h2>
            {activeOrders.map((order) => (
              <OrderTrackingCard key={order.id} order={order} to={`/mis-ordenes/${order.id}`} />
            ))}
          </section>
        )}

        <section className="px-4 pb-4">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="w-full flex items-center gap-2 h-12 px-4 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-hint text-left"
          >
            <Search size={16} className="shrink-0" /> Buscar negocios o productos…
          </button>
        </section>

        {status === "denied" && !hasLocation && (
          <div className="px-4 pb-4">
            <GeoPermissionHelp />
          </div>
        )}

        <NearbyBusinesses
          businesses={businesses || []}
          isLoading={loadingBusinesses}
          location={location}
          selected={selectedBusiness}
          onSelect={setSelectedBusiness}
          onLocate={handleLocate}
        />

        <BusinessRequestNotice />

        {stacks?.length > 0 && (
          <section className="px-4">
            <h2 className="text-ate-lg font-bold text-ate-text-primary m-0 mb-3">Productos</h2>
            {stacks.map((stack) => (
              <ProductStack key={stack.business.id} stack={stack} onAdd={addToCart} />
            ))}
          </section>
        )}

        {!isLoggedIn && (
          <>
            <BrandSteps />
            <BrandVision />
            <BrandPillars />
            <BrandPromise />
            <BusinessCTA />
          </>
        )}

        <BrandFooter />
      </main>

      <ProductSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <LateNightStoreModal />
    </div>
  );
};

export default HomePage;
