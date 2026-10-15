import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, Wallet, AlertTriangle, ArrowLeft, ChevronRight, Gift, Ticket } from "lucide-react";
import { useCart } from "../contexts/CartContext.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useLocation } from "../contexts/LocationContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { useAddresses } from "../hooks/useAddressGate.js";
import { orderService } from "../services/orderService.js";
import { formatPrice } from "../utils/units.js";
import { formatAddress } from "../utils/addressFields.js";
import { haversine } from "../utils/distance.js";
import { ORDER_LOCATION_REQUIRED_MESSAGE } from "../utils/messages.js";
import HeaderAction from "../components/layout/HeaderAction.jsx";
import AddressWizard from "../components/address/AddressWizard.jsx";
import AddressPickerModal from "../components/address/AddressPickerModal.jsx";
import OrderConfirmationModal from "../components/cart/OrderConfirmationModal.jsx";

const CheckoutPage = () => {
  const navigate = useNavigate();
  const { push } = useToast();
  const queryClient = useQueryClient();
  const { business, items, subtotal, clear } = useCart();
  const { user } = useAuth();
  const { getCurrentPosition } = useLocation();
  const { data: addresses, isLoading: loadingAddresses } = useAddresses();

  const [addressId, setAddressId] = useState(null);
  const [showPicker, setShowPicker] = useState(false);
  const [showWizard, setShowWizard] = useState(false);
  const [confirmed, setConfirmed] = useState(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [mismatch, setMismatch] = useState(null);
  const [currentCoords, setCurrentCoords] = useState(null);
  const [selected, setSelected] = useState(() =>
    user?.first_order_promo?.available ? "first_order" : "none"
  );

  const discount =
    selected === "first_order"
      ? { kind: "first_order" }
      : selected === "none"
      ? { kind: "none" }
      : { kind: "coupon", redemption_id: selected };

  useEffect(() => {
    if (addressId || !addresses?.length) return;
    const active = addresses.find((a) => a.is_active) || addresses[0];
    setAddressId(active.id);
  }, [addresses, addressId]);

  const quotePayload = business && items.length
    ? {
        business_id: business.id,
        address_id: addressId || undefined,
        discount,
        items: items.map((i) => ({
          product_id: i.product_id,
          quantity: i.quantity,
          note: i.note,
          ...(i.variant_label ? { variant_label: i.variant_label } : {}),
        })),
      }
    : null;

  const {
    data: quote,
    isLoading: quoting,
    isError: quoteError,
    error,
  } = useQuery({
    queryKey: [
      "quote",
      business?.id,
      addressId,
      selected,
      items.map((i) => `${i.line_id}:${i.quantity}`).join(","),
    ],
    queryFn: () => orderService.quote(quotePayload),
    enabled: Boolean(quotePayload),
    retry: false,
  });

  const mutation = useMutation({
    mutationFn: () => orderService.create({ ...quotePayload, ...currentCoords }),
    onSuccess: (order) => {
      setConfirmed(order);
      clear();
    },
    onError: (err) => push(err.message, "error", 6000),
  });

  if (confirmed) return <OrderConfirmationModal order={confirmed} />;

  if (!business || !items.length) return <Navigate to="/carrito" replace />;

  const selectedAddress = addresses?.find((a) => a.id === addressId) || null;
  const total = quote?.total ?? subtotal;
  const radius = quote?.proximity_radius_m ?? 100;
  const promoAvailable = quote?.promo_available === true;
  const availableCoupons = quote?.available_coupons || [];
  const discountAmount = Number(quote?.discount_amount) || 0;
  const hasDiscountOptions = promoAvailable || availableCoupons.length > 0;
  const optionClass =
    "flex items-center gap-2.5 rounded-ate-md border border-ate-border bg-ate-bg-input p-2.5 cursor-pointer";

  const handleVerify = async () => {
    if (!selectedAddress?.latitude || !selectedAddress?.longitude) return;
    setMismatch(null);
    setVerifying(true);
    const loc = await getCurrentPosition();
    setVerifying(false);
    if (!loc) {
      push(ORDER_LOCATION_REQUIRED_MESSAGE, "error", 7000);
      return;
    }
    const distanceM =
      haversine(
        loc.lat,
        loc.lng,
        Number(selectedAddress.latitude),
        Number(selectedAddress.longitude)
      ) * 1000;
    const tolerance = Math.min(Math.max(Number(loc.accuracy) || 0, 0), radius);
    if (distanceM - tolerance > radius) {
      setMismatch({ distanceM });
      return;
    }
    setCurrentCoords({
      current_latitude: loc.lat,
      current_longitude: loc.lng,
      current_accuracy: Number(loc.accuracy) || 0,
    });
    setShowConfirm(true);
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
          <ArrowLeft size={13} /> Editar carrito
        </button>

        <section className="mb-4">
          <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-2">
            Dirección de entrega
          </h2>
          {loadingAddresses ? (
            <div className="h-16 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
          ) : (
            <button
              type="button"
              onClick={() => setShowPicker(true)}
              className="w-full text-left rounded-ate-lg border border-ate-border bg-ate-bg-card p-3 flex gap-3 items-center"
            >
              <MapPin
                size={16}
                className={`shrink-0 ${
                  selectedAddress
                    ? selectedAddress.latitude && selectedAddress.longitude
                      ? "text-ate-green"
                      : "text-ate-amber"
                    : "text-ate-text-hint"
                }`}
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
                    {(!selectedAddress.latitude || !selectedAddress.longitude) && (
                      <span className="block text-ate-2xs text-ate-amber mt-0.5">
                        Sin ubicación en el mapa — edítala para poder pedir
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <span className="block text-ate-xs font-semibold text-ate-text-link">
                      Agregar dirección de entrega
                    </span>
                    <span className="block text-ate-2xs text-ate-text-hint">
                      Necesitas una dirección para poder pedir.
                    </span>
                  </>
                )}
              </span>
              <ChevronRight size={16} className="shrink-0 text-ate-text-hint" />
            </button>
          )}
        </section>

        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
          <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-2">Forma de pago</h2>
          <div className="flex items-center gap-3">
            <span className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-badge">
              <Wallet size={16} className="text-ate-text-primary" />
            </span>
            <span className="flex-1">
              <span className="block text-ate-xs font-semibold text-ate-text-primary">
                Efectivo al recibir
              </span>
              <span className="block text-ate-2xs text-ate-text-hint">
                Paga al repartidor cuando llegue tu pedido.
              </span>
            </span>
          </div>
        </section>

        {hasDiscountOptions && (
          <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mt-4">
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-2">Descuento</h2>
            <div className="space-y-2">
              {promoAvailable && (
                <label className={optionClass}>
                  <input
                    type="radio"
                    name="discount"
                    checked={selected === "first_order"}
                    onChange={() => setSelected("first_order")}
                  />
                  <Gift size={15} className="text-ate-text-savings shrink-0" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-ate-xs font-semibold text-ate-text-primary">
                      Promo primera compra
                    </span>
                    <span className="block text-ate-2xs text-ate-text-hint">
                      Envío y servicio gratis
                    </span>
                  </span>
                </label>
              )}
              {availableCoupons.map((coupon) => (
                <label key={coupon.id} className={optionClass}>
                  <input
                    type="radio"
                    name="discount"
                    checked={selected === coupon.id}
                    onChange={() => setSelected(coupon.id)}
                  />
                  <Ticket size={15} className="text-ate-text-secondary shrink-0" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-ate-xs font-semibold text-ate-text-primary truncate">
                      Envío gratis · {coupon.code}
                    </span>
                    {coupon.description && (
                      <span className="block text-ate-2xs text-ate-text-hint truncate">
                        {coupon.description}
                      </span>
                    )}
                  </span>
                </label>
              ))}
              <label className={optionClass}>
                <input
                  type="radio"
                  name="discount"
                  checked={selected === "none"}
                  onChange={() => setSelected("none")}
                />
                <span className="flex-1 text-ate-xs font-semibold text-ate-text-primary">
                  Sin descuento
                </span>
              </label>
            </div>
          </section>
        )}

        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
          <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-2">Resumen</h2>
          <dl className="m-0 space-y-2 text-ate-sm">
            <div className="flex justify-between">
              <dt className="text-ate-text-secondary">Productos</dt>
              <dd className="text-ate-text-primary m-0">{formatPrice(quote?.subtotal ?? subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ate-text-secondary">Servicio</dt>
              <dd className="text-ate-text-primary m-0">
                {quoting ? "…" : formatPrice(quote?.commission_amount ?? 0)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ate-text-secondary">
                Envío{" "}
                {quote?.items_count ? (
                  <span className="text-ate-text-hint">({quote.items_count} artículos)</span>
                ) : null}
              </dt>
              <dd className="text-ate-text-primary m-0">
                {quoting ? "…" : formatPrice(quote?.delivery_fee ?? 0)}
              </dd>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between">
                <dt className="text-ate-text-savings">Descuento</dt>
                <dd className="text-ate-text-savings m-0">−{formatPrice(discountAmount)}</dd>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-ate-border">
              <dt className="font-bold text-ate-text-primary">Total</dt>
              <dd className="font-bold text-ate-text-primary m-0">
                {quoting ? "…" : formatPrice(total)}
              </dd>
            </div>
          </dl>
          <p className="text-ate-2xs text-ate-text-hint mt-2 mb-0">
            Pedido para <strong>{business.name}</strong>.
          </p>
        </section>

        {quoteError && (
          <div className="flex items-start gap-2 rounded-ate-lg bg-ate-red/10 border border-ate-red/30 p-3 mt-4">
            <AlertTriangle size={16} className="text-ate-red shrink-0 mt-0.5" />
            <p className="text-ate-xs text-ate-red m-0">{error?.message}</p>
          </div>
        )}
      </main>

      <div className="fixed bottom-0 inset-x-0 z-40 bg-ate-bg-page/95 backdrop-blur border-t border-ate-border px-4 pt-4 ue-safe-bottom [--ue-safe-bottom-base:1rem] max-w-[480px] mx-auto">
        <button
          type="button"
          onClick={handleVerify}
          disabled={
            mutation.isPending ||
            quoting ||
            quoteError ||
            verifying ||
            !addressId ||
            !selectedAddress?.latitude
          }
          className="w-full ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold disabled:opacity-50"
        >
          {verifying
            ? "Verificando ubicación…"
            : mutation.isPending
            ? "Creando pedido…"
            : `Confirmar pedido · ${formatPrice(total)}`}
        </button>
      </div>

      {showConfirm && (
        <div className="fixed inset-0 z-[700] flex items-end justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowConfirm(false)} aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirmar pedido"
            className="relative w-full max-w-[480px] bg-ate-bg-card rounded-t-ate-lg p-6 pb-8 flex flex-col items-center text-center animate-fade-slide-up"
          >
            <AlertTriangle size={28} className="text-ate-amber" />
            <h2 className="text-ate-base font-bold text-ate-text-primary m-0 mt-3">
              ¿Procedemos con tu pedido?
            </h2>
            <p className="text-ate-sm text-ate-text-secondary mt-2 mb-2">
              Cuando un repartidor acepte tu pedido, ya no podrás hacerle cambios ni cancelar.
            </p>
            <p className="text-ate-2xs text-ate-green m-0 mb-5">
              Ubicación verificada en tu dirección de entrega.
            </p>
            <div className="w-full flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowConfirm(false);
                  mutation.mutate();
                }}
                className="flex-1 ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold"
              >
                Sí, Aytencargo
              </button>
              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold"
              >
                Espera, por favor
              </button>
            </div>
          </div>
        </div>
      )}

      {mismatch && (
        <div className="fixed inset-0 z-[700] flex items-end justify-center">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setMismatch(null)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="No estás en tu dirección de entrega"
            className="relative w-full max-w-[480px] bg-ate-bg-card rounded-t-ate-lg p-6 pb-8 flex flex-col items-center text-center animate-fade-slide-up"
          >
            <AlertTriangle size={28} className="text-ate-red" />
            <h2 className="text-ate-base font-bold text-ate-text-primary m-0 mt-3">
              No estás en tu dirección de entrega
            </h2>
            <p className="text-ate-sm text-ate-text-secondary mt-2 mb-5">
              Estás a {Math.round(mismatch.distanceM)} m de{" "}
              {selectedAddress?.label || "tu dirección"}. Acércate a menos de {radius} m o elige otra
              dirección para confirmar.
            </p>
            <div className="w-full flex flex-col gap-2">
              <button
                type="button"
                onClick={handleVerify}
                disabled={verifying}
                className="w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold disabled:opacity-50"
              >
                {verifying ? "Verificando…" : "Reintentar"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMismatch(null);
                  setShowPicker(true);
                }}
                className="w-full ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold"
              >
                Cambiar dirección
              </button>
            </div>
          </div>
        </div>
      )}

      {showWizard && (
        <AddressWizard
          open={showWizard}
          address={null}
          onClose={() => setShowWizard(false)}
          onSaved={(saved) => {
            queryClient.invalidateQueries({ queryKey: ["addresses"] });
            setShowWizard(false);
            setCurrentCoords(null);
            setAddressId(saved?.id ?? null);
          }}
        />
      )}

      <AddressPickerModal
        open={showPicker}
        addresses={addresses}
        selectedId={addressId}
        onSelect={(id) => {
          setAddressId(id);
          setCurrentCoords(null);
          setShowPicker(false);
        }}
        onAddNew={() => {
          setShowPicker(false);
          setShowWizard(true);
        }}
        onClose={() => setShowPicker(false)}
      />
    </div>
  );
};

export default CheckoutPage;
