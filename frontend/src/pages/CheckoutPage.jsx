import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, Wallet, AlertTriangle, ArrowLeft, ChevronRight, Ticket, Clock, Truck, Store } from "lucide-react";
import { useCart } from "../contexts/CartContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { useLocation as useGeoLocation } from "../contexts/LocationContext.jsx";
import { useAddresses } from "../hooks/useAddressGate.js";
import { orderService } from "../services/orderService.js";
import { formatPrice } from "../utils/units.js";
import { getDeliveryBreakdown } from "../utils/pricing.js";
import { formatAddress } from "../utils/addressFields.js";
import HeaderAction from "../components/layout/HeaderAction.jsx";
import AddressWizard from "../components/address/AddressWizard.jsx";
import AddressPickerModal from "../components/address/AddressPickerModal.jsx";
import AddressRequiredModal from "../components/address/AddressRequiredModal.jsx";
import OrderConfirmationModal from "../components/cart/OrderConfirmationModal.jsx";
import DriverLevelBadge from "../components/driver/DriverLevelBadge.jsx";
import DriverRatingSummary from "../components/driver/DriverRatingSummary.jsx";
import Sheet from "../ui/Sheet.jsx";

const CheckoutPage = () => {
  const navigate = useNavigate();
  const { push } = useToast();
  const queryClient = useQueryClient();
  const { business, items, subtotal, clear } = useCart();
  const { data: addresses, isLoading: loadingAddresses } = useAddresses();
  const { getCurrentPosition, getLastError } = useGeoLocation();

  const [addressId, setAddressId] = useState(null);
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
  const [channel, setChannel] = useState("aytencargo");
  const [selectedDriverId, setSelectedDriverId] = useState(null);

  const discount =
    selected === "none" ? { kind: "none" } : { kind: "coupon", redemption_id: selected };
  const selectedAddress = addresses?.find((a) => a.id === addressId) || null;
  const missingAddress = Boolean(
    !selectedAddress || !selectedAddress.latitude || !selectedAddress.longitude
  );

  useEffect(() => {
    if (addressId || !addresses?.length) return;
    const active = addresses.find((a) => a.is_active) || addresses[0];
    setAddressId(active.id);
  }, [addresses, addressId]);

  useEffect(() => {
    setSelectedDriverId(null);
  }, [business?.id, addressId, channel]);

  const {
    data: availableDrivers,
    isLoading: loadingDrivers,
  } = useQuery({
    queryKey: ["checkout-drivers", business?.id, addressId, channel],
    queryFn: () =>
      orderService.availableDrivers({ business_id: business.id, address_id: addressId }),
    enabled:
      Boolean(business?.id && addressId) &&
      channel === "aytencargo" &&
      !missingAddress,
    retry: false,
  });

  const drivers = useMemo(() => availableDrivers || [], [availableDrivers]);
  const selectedDriver = drivers.find((driver) => String(driver.id) === String(selectedDriverId));
  const requiresDriver = channel === "aytencargo" && drivers.length > 0;
  const unassignedDelivery =
    channel === "aytencargo" && !selectedDriverId && !loadingDrivers && drivers.length === 0;

  useEffect(() => {
    if (!selectedDriverId || loadingDrivers) return;
    if (!drivers.some((driver) => String(driver.id) === String(selectedDriverId))) {
      setSelectedDriverId(null);
    }
  }, [drivers, loadingDrivers, selectedDriverId]);

  const quotePayload = business && items.length
    ? {
        business_id: business.id,
        address_id: addressId || undefined,
        fulfillment_channel: channel,
        driver_id: channel === "aytencargo" ? selectedDriverId || undefined : undefined,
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
      channel,
      selectedDriverId,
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
      clear();
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["driver"] });
    },
    onError: (err) => push(err.message, "error", 6000),
  });

  if (confirmed) return <OrderConfirmationModal order={confirmed} />;

  if (!business || !items.length) return <Navigate to="/carrito" replace />;

  const total = quote?.total ?? subtotal;
  const availableCoupons = quote?.available_coupons || [];
  const deliveryBreakdown = getDeliveryBreakdown(quote);
  const hasDiscountOptions = availableCoupons.length > 0;
  const optionClass =
    "flex items-center gap-2.5 rounded-ate-md border border-ate-border bg-ate-bg-input p-2.5 cursor-pointer";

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
    if (requiresDriver && !selectedDriverId) {
      push("Elige un repartidor para continuar", "error");
      return;
    }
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
          <ArrowLeft size={14} /> Editar carrito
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

        {business.direct_sales_enabled && (
          <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-2">
              ¿Cómo quieres recibir tu pedido?
            </h2>
            <div className="space-y-2">
              <label className={optionClass}>
                <input
                  type="radio"
                  name="fulfillment_channel"
                  checked={channel === "aytencargo"}
                  onChange={() => setChannel("aytencargo")}
                />
                <Truck size={16} className="text-ate-text-secondary shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-ate-xs font-semibold text-ate-text-primary">
                    Entrega Aytencargo
                  </span>
                  <span className="block text-ate-2xs text-ate-text-hint">
                    Un repartidor de Aytencargo lleva tu pedido.
                  </span>
                </span>
              </label>
              <label className={optionClass}>
                <input
                  type="radio"
                  name="fulfillment_channel"
                  checked={channel === "store"}
                  onChange={() => setChannel("store")}
                />
                <Store size={16} className="text-ate-text-secondary shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-ate-xs font-semibold text-ate-text-primary">
                    Entrega directa de la tienda
                  </span>
                  <span className="block text-ate-2xs text-ate-text-hint">
                    La tienda gestiona la entrega. El envío lo pone el negocio.
                  </span>
                </span>
              </label>
            </div>
          </section>
        )}

        {channel === "aytencargo" && (
          <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-2">
              Elige tu repartidor
            </h2>
            {missingAddress ? (
              <p className="text-ate-2xs text-ate-text-hint m-0">
                Marca la ubicación de tu dirección para ver repartidores disponibles.
              </p>
            ) : loadingDrivers ? (
              <div className="h-20 rounded-ate-md bg-ate-bg-badge animate-skeleton-pulse" />
            ) : drivers.length ? (
              <div className="space-y-2">
                {drivers.map((driver) => {
                  const active = String(selectedDriverId) === String(driver.id);
                  return (
                    <label
                      key={driver.id}
                      className={`flex items-center gap-2.5 rounded-ate-md border p-2.5 cursor-pointer ${
                        active
                          ? "border-ate-border-strong bg-ate-bg-input"
                          : "border-ate-border bg-ate-bg-input"
                      }`}
                    >
                      <input
                        type="radio"
                        name="driver"
                        checked={active}
                        onChange={() => setSelectedDriverId(driver.id)}
                      />
                      <span className="flex-1 min-w-0">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span className="block text-ate-xs font-semibold text-ate-text-primary truncate">
                            {[driver.first_name, driver.last_name].filter(Boolean).join(" ") ||
                              "Repartidor"}
                          </span>
                          <DriverLevelBadge level={driver.level} />
                        </span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-ate-2xs text-ate-text-hint">
                          <DriverRatingSummary
                            average={driver.rating_average}
                            count={driver.rating_count}
                          />
                          <span>
                            {driver.distance_to_store_km} km al negocio ·{" "}
                            {driver.distance_to_customer_km} km al cliente
                          </span>
                        </span>
                      </span>
                      <span className="text-ate-xs font-bold text-ate-text-primary">
                        {formatPrice(driver.delivery_fee)}
                      </span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-ate-md bg-ate-amber-bg border border-ate-border p-3">
                <p className="text-ate-xs font-semibold text-ate-text-primary m-0">
                  No hay repartidores disponibles ahora.
                </p>
                <p className="text-ate-2xs text-ate-text-secondary mt-1 mb-0">
                  Tu pedido se creará sin asignar. El envío se calculará cuando un repartidor lo
                  acepte y te avisaremos del total actualizado.
                </p>
              </div>
            )}
          </section>
        )}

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
                {channel === "store"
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
                Envío {channel === "store" ? "(tienda)" : "(Aytencargo)"}{" "}
                {quote?.items_count ? (
                  <span className="text-ate-text-hint">({quote.items_count} artículos)</span>
                ) : null}
              </dt>
              <dd className="text-ate-text-primary m-0">
                {quoting ? (
                  "…"
                ) : unassignedDelivery ? (
                  <span className="text-ate-text-hint font-semibold">Por asignar</span>
                ) : deliveryBreakdown.isFree ? (
                  <span className="text-ate-text-savings font-semibold">GRATIS</span>
                ) : (
                  formatPrice(deliveryBreakdown.effectiveFee)
                )}
              </dd>
            </div>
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
          {((channel === "store" && business.direct_delivery_time_estimate) ||
            business.delivery_time_estimate) && (
            <p className="flex items-center gap-1.5 text-ate-2xs text-ate-text-secondary mt-1.5 mb-0">
              <Clock size={12} className="shrink-0" /> Tiempo de entrega:{" "}
              {channel === "store" && business.direct_delivery_time_estimate
                ? business.direct_delivery_time_estimate
                : business.delivery_time_estimate}
            </p>
          )}
        </section>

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
          disabled={
            mutation.isPending || quoting || loadingDrivers || (quoteError && !missingAddress)
          }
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
              {channel === "store"
                ? "La tienda gestionará la entrega de tu pedido."
                : selectedDriver
                ? `${[selectedDriver.first_name, selectedDriver.last_name].filter(Boolean).join(" ") || "El repartidor"} debe aceptar tu pedido. El envío de ${formatPrice(selectedDriver.delivery_fee)} quedará fijo cuando acepte.`
                : "Tu pedido se creará sin repartidor asignado y con envío por asignar. El total se actualizará cuando un repartidor lo acepte."}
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
