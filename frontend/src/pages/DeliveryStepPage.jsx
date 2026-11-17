import { useEffect } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronRight, MapPin, Store, Truck } from "lucide-react";
import { useCart } from "../contexts/CartContext.jsx";
import { useCheckoutDraft } from "../contexts/CheckoutDraftContext.jsx";
import { useAddresses } from "../hooks/useAddressGate.js";
import { formatAddress } from "../utils/addressFields.js";
import { formatPrice } from "../utils/units.js";
import HeaderAction from "../components/layout/HeaderAction.jsx";

const optionClass =
  "flex items-center gap-2.5 rounded-ate-md border border-ate-border bg-ate-bg-input p-2.5 cursor-pointer";

const DeliveryStepPage = () => {
  const navigate = useNavigate();
  const { business, items, subtotal } = useCart();
  const { addressId, channel, setAddressId, setChannel } = useCheckoutDraft();
  const { data: addresses, isLoading: loadingAddresses } = useAddresses();

  const mode = business?.fulfillment_mode || (business?.delivery_enabled ? "both" : "pickup");
  const canDelivery = mode === "delivery" || mode === "both";
  const canPickup = mode === "pickup" || mode === "both";
  const menuOnly = mode === "menu_only" || business?.orders_enabled === false;
  const effectiveChannel = canDelivery && channel === "delivery" ? "delivery" : "pickup";

  const selectedAddress = addresses?.find((address) => address.id === addressId) || null;
  const missingAddress = effectiveChannel === "delivery" && !selectedAddress;

  useEffect(() => {
    if (!canDelivery && channel === "delivery") setChannel("pickup");
    if (!canPickup && channel === "pickup") setChannel("delivery");
  }, [canDelivery, canPickup, channel, setChannel]);

  useEffect(() => {
    if (!addresses?.length) return;
    if (addressId && addresses.some((address) => address.id === addressId)) return;
    const preferred = addresses.find((address) => address.is_active) || addresses[0];
    if (preferred) setAddressId(preferred.id);
  }, [addresses, addressId, setAddressId]);

  if (!business || !items.length || menuOnly) return <Navigate to="/carrito" replace />;

  const deliveryFee = effectiveChannel === "delivery" ? Number(business.delivery_fee) || 0 : 0;
  const minOrder = Number(business.delivery_min_order) || 0;
  const belowMin = effectiveChannel === "delivery" && minOrder > 0 && subtotal < minOrder;
  const canContinue = !missingAddress && !belowMin;

  const handleContinue = () => {
    if (!canContinue) return;
    navigate("/carrito/checkout");
  };

  return (
    <div className="min-h-screen bg-ate-bg-page pb-[calc(10rem+env(safe-area-inset-bottom,0px))]">
      <HeaderAction>
        <span className="text-ate-2xs text-ate-text-hint">
          {items.length} {items.length === 1 ? "producto" : "productos"}
        </span>
      </HeaderAction>

      <main className="px-4 pt-2 animate-fade-slide-up">
        <button
          type="button"
          onClick={() => navigate("/carrito")}
          className="inline-flex items-center gap-1 text-ate-xs font-semibold text-ate-text-secondary bg-transparent border-none cursor-pointer p-0 mb-3"
        >
          <ArrowLeft size={14} /> Editar carrito
        </button>

        {canDelivery && canPickup && (
          <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-2">
              ¿Cómo quieres recibir tu pedido?
            </h2>
            <div className="space-y-2">
              <label className={optionClass}>
                <input
                  type="radio"
                  name="fulfillment_channel"
                  checked={effectiveChannel === "delivery"}
                  onChange={() => setChannel("delivery")}
                />
                <Truck size={16} className="text-ate-text-secondary shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-ate-xs font-semibold text-ate-text-primary">
                    Domicilio del negocio
                  </span>
                  <span className="block text-ate-2xs text-ate-text-hint">
                    El negocio se encarga de la entrega.
                    {deliveryFee > 0 ? ` Envío: ${formatPrice(deliveryFee)}.` : ""}
                  </span>
                </span>
              </label>
              <label className={optionClass}>
                <input
                  type="radio"
                  name="fulfillment_channel"
                  checked={effectiveChannel === "pickup"}
                  onChange={() => setChannel("pickup")}
                />
                <Store size={16} className="text-ate-text-secondary shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-ate-xs font-semibold text-ate-text-primary">
                    Recoger en tienda
                  </span>
                  <span className="block text-ate-2xs text-ate-text-hint">
                    Sin envío. Pagas al recoger.
                  </span>
                </span>
              </label>
            </div>
          </section>
        )}

        {effectiveChannel === "delivery" && (
          <section className="mb-4">
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-2">
              Dirección de entrega
            </h2>
            {loadingAddresses ? (
              <div className="h-16 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
            ) : (
              <div className="w-full rounded-ate-lg border border-ate-border bg-ate-bg-card p-3 flex gap-3 items-center">
                <MapPin
                  size={16}
                  className={`shrink-0 ${missingAddress ? "text-ate-amber" : "text-ate-green"}`}
                />
                <span className="flex-1 min-w-0">
                  {selectedAddress ? (
                    <>
                      <span className="block text-ate-xs font-semibold text-ate-text-primary">
                        {selectedAddress.label || "Dirección"}
                      </span>
                      <span className="block text-ate-2xs text-ate-text-hint">
                        {formatAddress(selectedAddress)}
                      </span>
                    </>
                  ) : (
                    <span className="block text-ate-xs font-semibold text-ate-text-link">
                      Necesitas una dirección para este envío.{" "}
                      <button
                        type="button"
                        onClick={() => navigate("/cuenta/direcciones")}
                        className="font-semibold text-ate-text-link bg-transparent border-none p-0 cursor-pointer underline"
                      >
                        Agregar dirección
                      </button>
                    </span>
                  )}
                </span>
              </div>
            )}

            <div className="mt-2 space-y-1 text-ate-2xs text-ate-text-secondary">
              {deliveryFee > 0 && (
                <p className="m-0">
                  Envío del negocio: <strong>{formatPrice(deliveryFee)}</strong>
                </p>
              )}
              {minOrder > 0 && (
                <p className="m-0">
                  Pedido mínimo para domicilio: <strong>{formatPrice(minOrder)}</strong>
                </p>
              )}
              {belowMin && (
                <p className="m-0 font-semibold text-ate-amber">
                  Te faltan {formatPrice(minOrder - subtotal)} para el pedido mínimo.
                </p>
              )}
              {business.delivery_notes && <p className="m-0">{business.delivery_notes}</p>}
            </div>
          </section>
        )}

        {effectiveChannel === "pickup" && (
          <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-2">
              Recoger en tienda
            </h2>
            <p className="text-ate-xs text-ate-text-secondary m-0">
              Recoge tu pedido en <strong>{business.name}</strong>
              {business.address?.street ? `, ${business.address.street}` : ""}. No se calcula
              envío.
            </p>
          </section>
        )}

        <p className="text-ate-2xs text-ate-text-hint m-0">
          La dirección y el cupón se pueden ajustar en el resumen final.
        </p>
      </main>

      <div className="fixed bottom-0 inset-x-0 z-40 bg-ate-bg-page border-t border-ate-border px-4 pt-4 ue-safe-bottom [--ue-safe-bottom-base:1rem] max-w-[480px] mx-auto">
        <button
          type="button"
          onClick={handleContinue}
          disabled={!canContinue}
          className="w-full ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold disabled:opacity-50 flex items-center justify-center gap-1"
        >
          Continuar al resumen · {formatPrice(subtotal + deliveryFee)}
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};

export default DeliveryStepPage;
