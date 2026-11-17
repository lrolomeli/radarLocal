import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShoppingBag, ArrowRight, Trash2, Clock } from "lucide-react";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useCart } from "../contexts/CartContext.jsx";
import { useLocation as useGeoLocation } from "../contexts/LocationContext.jsx";
import { useAddresses } from "../hooks/useAddressGate.js";
import { orderService } from "../services/orderService.js";
import { formatPrice } from "../utils/units.js";
import { ACTIVE_ORDER_STATUSES } from "../utils/orders.js";
import HeaderAction from "../components/layout/HeaderAction.jsx";
import CartItemRow from "../components/cart/CartItemRow.jsx";
import ReputationLimitModal from "../components/cart/ReputationLimitModal.jsx";
import AddressWizard from "../components/address/AddressWizard.jsx";
import AddressRequiredModal from "../components/address/AddressRequiredModal.jsx";
import BusinessLogo from "../ui/BusinessLogo.jsx";
import EmptyState from "../ui/EmptyState.jsx";

const CartPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isLoggedIn, reputation } = useAuth();
  const {
    business,
    items,
    subtotal,
    itemsCount,
    maxItems,
    setQuantity,
    setNote,
    removeItem,
    clear,
  } = useCart();
  const { data: addresses, isLoading: loadingAddresses } = useAddresses({ enabled: isLoggedIn });
  const { getCurrentPosition, getLastError } = useGeoLocation();
  const [showLimit, setShowLimit] = useState(false);
  const [showAddressRequired, setShowAddressRequired] = useState(false);
  const [showWizard, setShowWizard] = useState(false);
  const [locating, setLocating] = useState(false);
  const [wizardSeed, setWizardSeed] = useState(null);
  const [wizardError, setWizardError] = useState("");
  const [wizardErrorCode, setWizardErrorCode] = useState(null);

  const missingPinAddress = (addresses || []).find((a) => !a.latitude || !a.longitude) || null;
  const mode = business?.fulfillment_mode || (business?.delivery_enabled ? "both" : "pickup");
  const hasOrderAddress = Boolean((addresses || []).length);
  const menuOnly = mode === "menu_only" || business?.orders_enabled === false;
  // Solo se exige dirección aquí cuando el negocio únicamente reparte a domicilio.
  // Si hay pickup disponible, el cliente puede elegirlo en el paso de entrega.
  const requiresAddress = mode === "delivery";

  const goCheckout = () => {
    if (loadingAddresses) return;
    if (menuOnly) return;
    if (requiresAddress && !hasOrderAddress) {
      setShowAddressRequired(true);
      return;
    }
    navigate("/carrito/entrega");
  };

  const openAddressWizard = () => {
    setWizardSeed(null);
    setWizardError("");
    setWizardErrorCode(null);
    setShowAddressRequired(false);
    setShowWizard(true);
  };

  const handleUseLocation = async () => {
    setLocating(true);
    const coords = await getCurrentPosition();
    setLocating(false);
    setShowAddressRequired(false);
    if (!coords) {
      const lastError = getLastError?.();
      setWizardSeed(null);
      setWizardError(
        lastError?.code === 1
          ? "Tu ubicación está bloqueada en este dispositivo. Escribe tu dirección manualmente."
          : "No pudimos obtener tu ubicación. Escribe tu dirección manualmente."
      );
      setWizardErrorCode(lastError?.code ?? null);
    } else {
      setWizardSeed({ latitude: coords.lat, longitude: coords.lng });
      setWizardError("");
      setWizardErrorCode(null);
    }
    setShowWizard(true);
  };

  const { data: orders } = useQuery({
    queryKey: ["orders", "mine"],
    queryFn: () => orderService.mine(),
    enabled: isLoggedIn,
  });

  const outstanding = (orders || [])
    .filter((order) => ACTIVE_ORDER_STATUSES.includes(order.status))
    .reduce(
      (sum, order) => sum + (Number(order.reputation_amount ?? order.subtotal) || 0),
      0
    );
  const limit = reputation?.limit ?? null;
  const exempt = business?.reputation_exempt === true;
  const reachesLimit = isLoggedIn && !exempt && limit !== null && outstanding + subtotal > limit;

  if (!items.length) {
    return (
      <div className="min-h-screen bg-ate-bg-page flex flex-col">
        <div className="flex-1 grid place-items-center px-8 text-center">
          <EmptyState
            icon={ShoppingBag}
            title="Tu carrito está vacío."
            description="Agrega productos de tus negocios favoritos para empezar un pedido."
            action={
              <Link
                to="/"
                className="inline-block rounded-ate-lg bg-ate-ink text-white text-ate-sm font-semibold px-4 ue-touch-target leading-[3rem] no-underline"
              >
                Explorar negocios
              </Link>
            }
            plain
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ate-bg-page pb-[calc(10rem+env(safe-area-inset-bottom,0px))]">
      <HeaderAction>
        <button
          type="button"
          onClick={clear}
          className="inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-red bg-transparent border-none cursor-pointer"
        >
          <Trash2 size={14} /> Vaciar
        </button>
      </HeaderAction>

      <main className="px-4 animate-fade-slide-up">
        <Link
          to={`/${business.slug}`}
          className="flex items-center gap-2 rounded-ate-lg bg-ate-bg-badge border border-ate-border px-3 py-2.5 mt-2 mb-4 no-underline"
        >
          <BusinessLogo
            logo={business.logo}
            className="w-8 h-8 rounded-ate-md"
            iconSize={15}
            iconClassName="text-ate-text-hint"
          />
          <span className="flex-1 text-ate-xs font-semibold text-ate-text-primary truncate">
            {business.name}
          </span>
          <span className="inline-flex items-center gap-1 text-ate-2xs text-ate-text-link">
            Seguir comprando <ArrowRight size={12} />
          </span>
        </Link>

        {business.delivery_time_estimate && (
          <p className="flex items-center gap-1.5 text-ate-2xs text-ate-text-secondary m-0 -mt-2 mb-3">
            <Clock size={12} className="shrink-0" /> Tiempo de entrega: {business.delivery_time_estimate}
          </p>
        )}

        <h1 className="text-ate-lg font-bold text-ate-text-primary m-0 mb-3">Tu carrito</h1>

        <ul className="list-none p-0 m-0 space-y-3">
          {items.map((item) => (
            <CartItemRow
              key={item.line_id}
              item={item}
              max={
                maxItems
                  ? item.quantity + Math.max(maxItems - itemsCount, 0)
                  : 9999
              }
              onQuantityChange={(value) => setQuantity(item.line_id, value)}
              onNoteChange={(value) => setNote(item.line_id, value)}
              onRemove={() => removeItem(item.line_id)}
            />
          ))}
        </ul>

        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mt-4">
          <dl className="m-0 space-y-2 text-ate-sm">
            <div className="flex justify-between">
              <dt className="font-bold text-ate-text-primary">Subtotal</dt>
              <dd className="font-bold text-ate-text-primary m-0">{formatPrice(subtotal)}</dd>
            </div>
          </dl>
          <p className="text-ate-2xs text-ate-text-hint mt-2 mb-0">
            El servicio y el envío se calculan al confirmar tu pedido.
          </p>
        </section>

        {maxItems ? (
          <p
            className={`text-ate-2xs mt-3 mb-0 ${
              itemsCount >= maxItems ? "text-ate-red font-semibold" : "text-ate-text-hint"
            }`}
          >
            {itemsCount >= maxItems
              ? `Alcanzaste el máximo de ${maxItems} artículos por pedido.`
              : `Máximo ${maxItems} artículos por pedido.`}
          </p>
        ) : null}

        {reachesLimit && (
          <button
            type="button"
            onClick={() => setShowLimit(true)}
            className="w-full mt-4 rounded-ate-lg bg-ate-amber-bg border border-ate-border p-3 text-left cursor-pointer"
          >
            <span className="block text-ate-xs font-semibold text-ate-text-primary">
              Superaste tu límite de compra
            </span>
            <span className="block text-ate-2xs text-ate-text-secondary mt-0.5">
              Has superado tu límite de {formatPrice(limit)}. Completa compras de menor valor para
              aumentarlo. Toca para ver más detalles.
            </span>
          </button>
        )}

        {isLoggedIn && exempt && (
          <div className="w-full mt-4 rounded-ate-lg bg-ate-bg-badge border border-ate-border p-3 text-left">
            <span className="block text-ate-xs font-semibold text-ate-text-primary">
              Este negocio no tiene límite de compra
            </span>
            <span className="block text-ate-2xs text-ate-text-secondary mt-0.5">
              Puedes comprar sin límite de reputación y cada compra sube tu nivel.
            </span>
          </div>
        )}
      </main>

      <div className="fixed bottom-0 inset-x-0 z-40 bg-ate-bg-page border-t border-ate-border px-4 pt-4 ue-safe-bottom [--ue-safe-bottom-base:1rem] max-w-[480px] mx-auto">
        {isLoggedIn ? (
          reachesLimit ? (
            <button
              type="button"
              onClick={() => setShowLimit(true)}
              className="block w-full ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold text-center leading-[3rem] opacity-70"
            >
              Límite alcanzado
            </button>
          ) : (
            <button
              type="button"
              onClick={goCheckout}
              disabled={loadingAddresses}
              className="block w-full ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold text-center leading-[3rem] disabled:opacity-60"
            >
              Continuar · {formatPrice(subtotal)}
            </button>
          )
        ) : (
          <div className="space-y-2">
            <Link
              to="/auth/login"
              state={{ from: "/carrito" }}
              className="block w-full ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold text-center leading-[3rem] no-underline"
            >
              Inicia sesión para continuar
            </Link>
            <Link
              to="/auth/register"
              state={{ from: "/carrito" }}
              className="block text-center text-ate-xs font-semibold text-ate-text-link no-underline"
            >
              ¿Primera vez? Crea tu cuenta
            </Link>
          </div>
        )}
      </div>

      <ReputationLimitModal
        open={showLimit}
        onClose={() => setShowLimit(false)}
        reputation={reputation}
      />

      <AddressRequiredModal
        open={showAddressRequired}
        onClose={() => setShowAddressRequired(false)}
        onAddAddress={openAddressWizard}
        onUseLocation={handleUseLocation}
        locating={locating}
      />

      {showWizard && (
        <AddressWizard
          open={showWizard}
          address={missingPinAddress}
          initialCoords={wizardSeed}
          initialError={wizardError}
          initialLocationErrorCode={wizardErrorCode}
          onClose={() => setShowWizard(false)}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ["addresses"] });
            setShowWizard(false);
            setWizardSeed(null);
            setWizardError("");
            setWizardErrorCode(null);
            navigate("/carrito/entrega");
          }}
        />
      )}
    </div>
  );
};

export default CartPage;
