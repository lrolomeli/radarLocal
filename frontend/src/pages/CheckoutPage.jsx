import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  MapPin,
  Wallet,
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  Ticket,
  Clock,
  Truck,
  Store,
  UserCheck,
} from "lucide-react";
import { useCart } from "../contexts/CartContext.jsx";
import { useCheckoutDraft } from "../contexts/CheckoutDraftContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { useLocation as useGeoLocation } from "../contexts/LocationContext.jsx";
import { useAddresses } from "../hooks/useAddressGate.js";
import { orderService } from "../services/orderService.js";
import { formatPrice } from "../utils/units.js";
import { getDeliveryBreakdown, isDriverRiskMode } from "../utils/pricing.js";
import { formatAddress } from "../utils/addressFields.js";
import HeaderAction from "../components/layout/HeaderAction.jsx";
import AddressWizard from "../components/address/AddressWizard.jsx";
import AddressPickerModal from "../components/address/AddressPickerModal.jsx";
import AddressRequiredModal from "../components/address/AddressRequiredModal.jsx";
import OrderConfirmationModal from "../components/cart/OrderConfirmationModal.jsx";
import DriverLevelBadge from "../components/driver/DriverLevelBadge.jsx";
import DriverRatingSummary from "../components/driver/DriverRatingSummary.jsx";
import Sheet from "../ui/Sheet.jsx";

const OrderSummary = ({
  business,
  quote,
  quoting,
  subtotal,
  storeChannel,
  pickupChannel,
  waitingForDriver,
  deliveryBreakdown,
  total,
}) => {
  const driverRisk = isDriverRiskMode(quote?.commission_mode);
  const showsService = !driverRisk && Number(quote?.commission_amount) > 0;
  return (
  <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
    <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-2">Resumen</h2>
    <dl className="m-0 space-y-2 text-ate-sm">
      <div className="flex justify-between">
        <dt className="text-ate-text-secondary">Productos</dt>
        <dd className="text-ate-text-primary m-0">{formatPrice(quote?.subtotal ?? subtotal)}</dd>
      </div>
      {showsService && (
        <div className="flex justify-between">
          <dt className="text-ate-text-secondary">Servicio</dt>
          <dd className="text-ate-text-primary m-0">
            {quoting ? "…" : formatPrice(quote?.commission_amount ?? 0)}
          </dd>
        </div>
      )}
      {!pickupChannel && (
        <div className="flex justify-between">
          <dt className="text-ate-text-secondary">
            Envío {storeChannel ? "(tienda)" : "(Aytencargo)"}{" "}
            {quote?.items_count ? (
              <span className="text-ate-text-hint">({quote.items_count} artículos)</span>
            ) : null}
          </dt>
          <dd className="text-ate-text-primary m-0">
            {quoting ? (
              "…"
            ) : waitingForDriver ? (
              <span className="text-ate-text-hint font-semibold">Por asignar</span>
            ) : deliveryBreakdown.isFree ? (
              <span className="text-ate-text-savings font-semibold">GRATIS</span>
            ) : (
              formatPrice(deliveryBreakdown.effectiveFee)
            )}
          </dd>
        </div>
      )}
      {!quoting && driverRisk && Number(quote?.risk_fee_amount) > 0 && (
        <div className="flex justify-between text-ate-2xs text-ate-text-hint">
          <dt>Incluye riesgo ({quote.risk_fee_rate}%)</dt>
          <dd className="m-0">{formatPrice(quote.risk_fee_amount)}</dd>
        </div>
      )}
      {!quoting && deliveryBreakdown.remainingDiscount > 0 && (
        <div className="flex justify-between">
          <dt className="text-ate-text-savings">Descuento</dt>
          <dd className="text-ate-text-savings m-0">
            −{formatPrice(deliveryBreakdown.remainingDiscount)}
          </dd>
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
    {((storeChannel && business.direct_delivery_time_estimate) ||
      business.delivery_time_estimate) && (
      <p className="flex items-center gap-1.5 text-ate-2xs text-ate-text-secondary mt-1.5 mb-0">
        <Clock size={12} className="shrink-0" /> Tiempo de entrega:{" "}
        {storeChannel && business.direct_delivery_time_estimate
          ? business.direct_delivery_time_estimate
          : business.delivery_time_estimate}
      </p>
    )}
  </section>
  );
};

const CheckoutPage = () => {
  const navigate = useNavigate();
  const { push } = useToast();
  const queryClient = useQueryClient();
  const { business, items, subtotal, clear } = useCart();
  const {
    addressId,
    channel,
    driverMode,
    driverId,
    driver,
    setAddressId,
    reset,
  } = useCheckoutDraft();
  const { data: addresses, isLoading: loadingAddresses } = useAddresses();
  const { getCurrentPosition, getLastError } = useGeoLocation();

  const [showPicker, setShowPicker] = useState(false);
  const [showWizard, setShowWizard] = useState(false);
  const [wizardAddress, setWizardAddress] = useState(null);
  const [locating, setLocating] = useState(false);
  const [wizardSeed, setWizardSeed] = useState(null);
  const [wizardError, setWizardError] = useState("");
  const [wizardErrorCode, setWizardErrorCode] = useState(null);
  const [showAddressRequired, setShowAddressRequired] = useState(false);
  const [confirmed, setConfirmed] = useState(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [selected, setSelected] = useState("none");

  const canPickup = business?.pickup_enabled === true;
  const pickup = channel === "pickup" && canPickup;
  const effectiveChannel =
    channel === "store" && business?.direct_sales_enabled
      ? "store"
      : pickup
      ? "pickup"
      : "aytencargo";
  const storeChannel = effectiveChannel === "store";
  const pickupChannel = effectiveChannel === "pickup";
  const autoMode = driverMode === "auto";
  const discount =
    selected === "none" ? { kind: "none" } : { kind: "coupon", redemption_id: selected };
  const selectedAddress = addresses?.find((address) => address.id === addressId) || null;
  const missingAddress =
    !pickupChannel &&
    Boolean(!selectedAddress || !selectedAddress.latitude || !selectedAddress.longitude);

  useEffect(() => {
    if (!addresses?.length) return;
    if (addressId && addresses.some((address) => address.id === addressId)) return;
    const preferred =
      addresses.find((a) => a.is_active && a.latitude && a.longitude) ||
      addresses.find((a) => a.latitude && a.longitude) ||
      addresses.find((a) => a.is_active) ||
      addresses[0];
    if (preferred) setAddressId(preferred.id);
  }, [addresses, addressId, setAddressId]);

  const quotePayload = business && items.length
    ? {
        business_id: business.id,
        address_id: pickupChannel ? undefined : addressId || undefined,
        fulfillment_channel: effectiveChannel,
        driver_id:
          effectiveChannel === "aytencargo" && driverMode === "driver"
            ? driverId || undefined
            : undefined,
        auto_assign: effectiveChannel === "aytencargo" && autoMode,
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
      effectiveChannel,
      driverMode,
      driverId,
      items.map((i) => `${i.line_id}:${i.quantity}`).join(","),
    ],
    queryFn: () => orderService.quote(quotePayload),
    enabled: Boolean(quotePayload),
    retry: false,
  });

  const mutation = useMutation({
    mutationFn: () => orderService.create(quotePayload),
    onSuccess: (order) => {
      setConfirmed(order);
      reset();
      clear();
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["driver"] });
    },
    onError: (err) => push(err.message, "error", 6000),
  });

  if (confirmed) return <OrderConfirmationModal order={confirmed} />;

  if (!business || !items.length) return <Navigate to="/carrito" replace />;

  if (effectiveChannel === "aytencargo" && !driverId && !autoMode) {
    return <Navigate to="/carrito/entrega" replace />;
  }

  const total = quote?.total ?? subtotal;
  const availableCoupons = quote?.available_coupons || [];
  const deliveryBreakdown = getDeliveryBreakdown(quote);
  const hasDiscountOptions = availableCoupons.length > 0;
  const waitingForDriver = effectiveChannel === "aytencargo" && autoMode;
  const optionClass =
    "flex items-center gap-2.5 rounded-ate-md border border-ate-border bg-ate-bg-input p-2.5 cursor-pointer";

  const navigateToDelivery = () => navigate("/carrito/entrega");

  const changeAddress = (id) => {
    if (id === addressId) return;
    if (driverMode === "driver") {
      push("Cambió la dirección. Elige tu repartidor de nuevo.", "info", 4500);
    }
    setAddressId(id);
  };

  const openAddressWizard = () => {
    setWizardSeed(null);
    setWizardError("");
    setWizardErrorCode(null);
    setWizardAddress(
      selectedAddress && (!selectedAddress.latitude || !selectedAddress.longitude)
        ? selectedAddress
        : null
    );
    setShowAddressRequired(false);
    setShowWizard(true);
  };

  const handleUseLocation = async () => {
    setLocating(true);
    const coords = await getCurrentPosition();
    setLocating(false);
    setShowAddressRequired(false);
    setWizardAddress(
      selectedAddress && (!selectedAddress.latitude || !selectedAddress.longitude)
        ? selectedAddress
        : null
    );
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

  const handleConfirm = () => {
    if (missingAddress) {
      setShowAddressRequired(true);
      return;
    }
    setShowConfirm(true);
  };

  const driverName = driver
    ? [driver.first_name, driver.last_name].filter(Boolean).join(" ") || "Repartidor"
    : null;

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

        {!pickupChannel && (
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
        )}

        {pickupChannel && (
          <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-2">
              Recoger en tienda
            </h2>
            <p className="text-ate-xs text-ate-text-secondary m-0">
              Recoge tu pedido en <strong>{business.name}</strong>
              {business.address?.street ? `, ${business.address.street}` : ""}. Paga al recoger.
            </p>
          </section>
        )}

        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
          <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-2">
            Entrega y repartidor
          </h2>
          <dl className="m-0 space-y-2 text-ate-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-ate-text-secondary">Modalidad</dt>
              <dd className="text-ate-text-primary m-0 flex items-center gap-1.5">
                {storeChannel || pickupChannel ? <Store size={14} /> : <Truck size={14} />}
                {pickupChannel
                  ? "Recoger en tienda"
                  : storeChannel
                  ? "Entrega de la tienda"
                  : "Aytencargo"}
              </dd>
            </div>
            {!storeChannel && !pickupChannel && (
              <div className="flex justify-between gap-3">
                <dt className="text-ate-text-secondary">Repartidor</dt>
                <dd className="text-ate-text-primary m-0 text-right">
                  {autoMode ? (
                    <span className="inline-flex items-center gap-1.5">
                      <UserCheck size={14} /> Asignación automática
                    </span>
                  ) : (
                    <span className="inline-flex flex-wrap items-center justify-end gap-1.5">
                      <span>{driverName || "Repartidor"}</span>
                      <DriverLevelBadge level={driver?.level} />
                    </span>
                  )}
                </dd>
              </div>
            )}
            {!storeChannel && !pickupChannel && driver && !autoMode && (
              <div className="flex justify-between gap-3">
                <dt className="text-ate-text-secondary">Reputación</dt>
                <dd className="text-ate-text-primary m-0">
                  <DriverRatingSummary
                    average={driver.rating_average}
                    count={driver.rating_count}
                  />
                </dd>
              </div>
            )}
          </dl>
          {autoMode && (
            <p className="text-ate-2xs text-ate-text-hint mt-2 mb-0">
              Enviaremos tu pedido al primer repartidor disponible de tu zona.
            </p>
          )}
          <button
            type="button"
            onClick={navigateToDelivery}
            className="mt-3 inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-text-link bg-transparent border-none cursor-pointer p-0"
          >
            Cambiar entrega <ChevronRight size={12} />
          </button>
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
                {pickupChannel
                  ? "Paga en la tienda cuando recojas tu pedido."
                  : storeChannel
                  ? "Paga a la tienda cuando llegue tu pedido."
                  : "Paga al repartidor cuando llegue tu pedido."}
              </span>
            </span>
          </div>
        </section>

        {hasDiscountOptions && (
          <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mt-4">
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-2">Descuento</h2>
            <div className="space-y-2">
              {availableCoupons.map((coupon) => (
                <label key={coupon.id} className={optionClass}>
                  <input
                    type="radio"
                    name="discount"
                    checked={selected === coupon.id}
                    onChange={() => setSelected(coupon.id)}
                  />
                  <Ticket size={14} className="text-ate-text-secondary shrink-0" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-ate-xs font-semibold text-ate-text-primary truncate">
                      {coupon.covers_service ? "Envío y servicio gratis" : "Envío gratis"} ·{" "}
                      {coupon.code}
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

        <OrderSummary
          business={business}
          quote={quote}
          quoting={quoting}
          subtotal={subtotal}
          storeChannel={storeChannel}
          pickupChannel={pickupChannel}
          waitingForDriver={waitingForDriver}
          deliveryBreakdown={deliveryBreakdown}
          total={total}
        />

        {quoteError && !missingAddress && (
          <div className="flex items-start gap-2 rounded-ate-lg bg-ate-red/10 border border-ate-red/30 p-3 mt-4">
            <AlertTriangle size={16} className="text-ate-red shrink-0 mt-0.5" />
            <p className="text-ate-xs text-ate-red m-0">{error?.message}</p>
          </div>
        )}
      </main>

      <div className="fixed bottom-0 inset-x-0 z-40 bg-ate-bg-page border-t border-ate-border px-4 pt-4 ue-safe-bottom [--ue-safe-bottom-base:1rem] max-w-[480px] mx-auto">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={mutation.isPending || quoting || (quoteError && !missingAddress)}
          className="w-full ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold disabled:opacity-50"
        >
          {mutation.isPending ? "Creando pedido…" : `Confirmar pedido · ${formatPrice(total)}`}
        </button>
      </div>

      {showConfirm && (
        <Sheet
          open
          onClose={() => setShowConfirm(false)}
          label="Confirmar pedido"
          zIndex={700}
          panelClassName="p-6 pb-8 flex flex-col items-center text-center"
        >
          <AlertTriangle size={28} className="text-ate-amber" />
          <h2 className="text-ate-base font-bold text-ate-text-primary m-0 mt-3">
            ¿Procedemos con tu pedido?
          </h2>
          <p className="text-ate-sm text-ate-text-secondary mt-2 mb-5">
            {pickupChannel
              ? "Recogerás tu pedido en la tienda y pagarás al recoger."
              : storeChannel
              ? "La tienda gestionará la entrega de tu pedido."
              : autoMode
              ? "Enviaremos tu pedido al primer repartidor disponible de tu zona. El envío quedará fijo cuando acepte."
              : `${driverName || "El repartidor"} debe aceptar tu pedido. El envío de ${formatPrice(
                  driver?.delivery_fee ?? 0
                )} quedará fijo cuando acepte.`}
          </p>
          <div className="w-full flex gap-2">
            <button
              type="button"
              onClick={() => {
                setShowConfirm(false);
                mutation.mutate();
              }}
              className="flex-1 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold"
            >
              Sí, confirmar
            </button>
            <button
              type="button"
              onClick={() => setShowConfirm(false)}
              className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold"
            >
              Espera, por favor
            </button>
          </div>
        </Sheet>
      )}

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
          address={wizardAddress}
          initialCoords={wizardSeed}
          initialError={wizardError}
          initialLocationErrorCode={wizardErrorCode}
          onClose={() => setShowWizard(false)}
          onSaved={(saved) => {
            queryClient.invalidateQueries({ queryKey: ["addresses"] });
            setShowWizard(false);
            setWizardAddress(null);
            setWizardSeed(null);
            setWizardError("");
            setWizardErrorCode(null);
            if (saved?.id) changeAddress(saved.id);
          }}
        />
      )}

      <AddressPickerModal
        open={showPicker}
        addresses={addresses}
        selectedId={addressId}
        onSelect={(id) => {
          changeAddress(id);
          setShowPicker(false);
        }}
        onAddNew={() => {
          setShowPicker(false);
          openAddressWizard();
        }}
        onClose={() => setShowPicker(false)}
      />
    </div>
  );
};

export default CheckoutPage;
