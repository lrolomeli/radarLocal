import { useEffect, useMemo } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronRight, MapPin, Store, Truck, UserCheck } from "lucide-react";
import { useCart } from "../contexts/CartContext.jsx";
import { useCheckoutDraft } from "../contexts/CheckoutDraftContext.jsx";
import { useAddresses } from "../hooks/useAddressGate.js";
import { orderService } from "../services/orderService.js";
import { formatAddress } from "../utils/addressFields.js";
import { formatPrice } from "../utils/units.js";
import HeaderAction from "../components/layout/HeaderAction.jsx";
import DriverLevelBadge from "../components/driver/DriverLevelBadge.jsx";
import DriverRatingSummary from "../components/driver/DriverRatingSummary.jsx";

const optionClass =
  "flex items-center gap-2.5 rounded-ate-md border border-ate-border bg-ate-bg-input p-2.5 cursor-pointer";

const DeliveryStepPage = () => {
  const navigate = useNavigate();
  const { business, items, subtotal } = useCart();
  const {
    addressId,
    channel,
    driverMode,
    driverId,
    setAddressId,
    setChannel,
    selectDriver,
    selectAuto,
  } = useCheckoutDraft();
  const { data: addresses, isLoading: loadingAddresses } = useAddresses();

  const canStore = business?.direct_sales_enabled === true;
  const canPickup = business?.pickup_enabled === true;
  const pickup = channel === "pickup" && canPickup;
  const effectiveChannel =
    channel === "store" && canStore
      ? "store"
      : pickup
      ? "pickup"
      : "aytencargo";
  const selectedAddress = addresses?.find((address) => address.id === addressId) || null;
  const missingAddress =
    effectiveChannel !== "pickup" &&
    Boolean(!selectedAddress || !selectedAddress.latitude || !selectedAddress.longitude);

  useEffect(() => {
    if (!addresses?.length) return;
    if (addressId && addresses.some((address) => address.id === addressId)) return;
    const preferred =
      addresses.find((address) => address.is_active && address.latitude && address.longitude) ||
      addresses.find((address) => address.latitude && address.longitude) ||
      addresses.find((address) => address.is_active) ||
      addresses[0];
    if (preferred) setAddressId(preferred.id);
  }, [addresses, addressId, setAddressId]);

  const { data: availableDrivers, isLoading: loadingDrivers } = useQuery({
    queryKey: ["checkout-drivers", business?.id, addressId, effectiveChannel, subtotal],
    queryFn: () =>
      orderService.availableDrivers({
        business_id: business.id,
        address_id: addressId,
        subtotal,
      }),
    enabled:
      Boolean(business?.id && addressId) &&
      effectiveChannel === "aytencargo" &&
      !missingAddress,
    retry: false,
  });

  const drivers = useMemo(() => availableDrivers || [], [availableDrivers]);

  useEffect(() => {
    if (effectiveChannel !== "aytencargo") return;
    if (loadingDrivers || missingAddress) return;
    if (!drivers.length && driverMode !== "auto") selectAuto();
  }, [drivers, effectiveChannel, driverMode, loadingDrivers, missingAddress, selectAuto]);

  useEffect(() => {
    if (!driverId) return;
    if (loadingDrivers) return;
    if (!drivers.some((driver) => String(driver.id) === String(driverId))) {
      if (driverMode !== "auto") selectDriver(null);
    }
  }, [drivers, driverId, driverMode, loadingDrivers, selectDriver]);

  if (!business || !items.length) return <Navigate to="/carrito" replace />;

  const selectedDriver = drivers.find((driver) => String(driver.id) === String(driverId));
  const autoSelected = driverMode === "auto";
  const specificSelected = Boolean(selectedDriver);
  const hasDriverChoice =
    effectiveChannel === "store" ||
    effectiveChannel === "pickup" ||
    autoSelected ||
    specificSelected;
  const canContinue = hasDriverChoice && !missingAddress && !loadingDrivers;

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

        {effectiveChannel !== "pickup" && (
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
                    {missingAddress && (
                      <span className="block text-ate-2xs text-ate-amber mt-0.5">
                        Sin ubicación en el mapa. Vuelve al carrito para actualizarla.
                      </span>
                    )}
                  </>
                ) : (
                  <span className="block text-ate-xs font-semibold text-ate-text-link">
                    Necesitas una dirección para poder pedir.
                  </span>
                )}
              </span>
            </div>
          )}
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

        {(business.direct_sales_enabled || business.pickup_enabled) && (
          <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-2">
              ¿Cómo quieres recibir tu pedido?
            </h2>
            <div className="space-y-2">
              <label className={optionClass}>
                <input
                  type="radio"
                  name="fulfillment_channel"
                  checked={effectiveChannel === "aytencargo"}
                  onChange={() => setChannel("aytencargo")}
                />
                <Truck size={16} className="text-ate-text-secondary shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-ate-xs font-semibold text-ate-text-primary">
                    Entrega Aytencargo
                  </span>
                  <span className="block text-ate-2xs text-ate-text-hint">
                    Elige un repartidor o deja que te asignemos uno.
                  </span>
                </span>
              </label>
              <label className={optionClass}>
                <input
                  type="radio"
                  name="fulfillment_channel"
                  checked={effectiveChannel === "store"}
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
              {business.pickup_enabled && (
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
                      Sin envío ni repartidor. Pagas al recoger.
                    </span>
                  </span>
                </label>
              )}
            </div>
          </section>
        )}

        {effectiveChannel === "aytencargo" && (
          <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-2">
              Repartidor
            </h2>

            {missingAddress ? (
              <p className="text-ate-2xs text-ate-text-hint m-0">
                Marca la ubicación de tu dirección para ver repartidores disponibles.
              </p>
            ) : loadingDrivers ? (
              <div className="h-20 rounded-ate-md bg-ate-bg-badge animate-skeleton-pulse" />
            ) : (
              <div className="space-y-2">
                <label
                  className={`flex items-center gap-2.5 rounded-ate-md border p-2.5 cursor-pointer ${
                    autoSelected
                      ? "border-ate-border-strong bg-ate-bg-input"
                      : "border-ate-border bg-ate-bg-input"
                  }`}
                >
                  <input
                    type="radio"
                    name="driver"
                    checked={autoSelected}
                    onChange={selectAuto}
                  />
                  <UserCheck size={16} className="text-ate-text-secondary shrink-0" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-ate-xs font-semibold text-ate-text-primary">
                      Asignar automáticamente
                    </span>
                    <span className="block text-ate-2xs text-ate-text-hint">
                      {drivers.length
                        ? "Te asignamos al repartidor disponible más conveniente."
                        : "Te enviaremos la solicitud al primero que se conecte."}
                    </span>
                  </span>
                </label>

                {drivers.map((driver) => {
                  const active = String(driverId) === String(driver.id);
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
                        onChange={() => selectDriver(driver)}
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
                      <span className="text-right">
                        <span className="block text-ate-xs font-bold text-ate-text-primary">
                          {formatPrice(driver.delivery_fee)}
                        </span>
                        {Number(driver.risk_fee) > 0 && (
                          <span className="block text-ate-2xs text-ate-text-hint">
                            incluye {formatPrice(driver.risk_fee)} de riesgo
                          </span>
                        )}
                      </span>
                    </label>
                  );
                })}

                {!drivers.length && (
                  <div className="rounded-ate-md bg-ate-amber-bg border border-ate-border p-3">
                    <p className="text-ate-xs font-semibold text-ate-text-primary m-0">
                      No hay repartidores disponibles ahora.
                    </p>
                    <p className="text-ate-2xs text-ate-text-secondary mt-1 mb-0">
                      Tu pedido quedará esperando y se enviará la solicitud en cuanto un
                      repartidor de tu zona se conecte.
                    </p>
                  </div>
                )}
              </div>
            )}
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
          Continuar al resumen · {formatPrice(subtotal)}
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};

export default DeliveryStepPage;
