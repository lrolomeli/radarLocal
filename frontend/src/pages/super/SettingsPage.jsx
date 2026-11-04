import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Percent, Truck, Route, Star, Gift, Store } from "lucide-react";
import { superSettingsService } from "../../services/superSettingsService.js";
import { businessService } from "../../services/businessService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import ApplyChangesBar from "../../ui/ApplyChangesBar.jsx";

const DEFAULT_LATE_NIGHT_BODY =
  "¿Es tarde y no quieres salir? ¿Ya es la quinta vez que te mandan a la tienda? ¿Tienes trabajo que terminar?\n\nDinos qué necesitas que te llevemos de la tienda. No te limites por 5 pesos.";

const settingsToValues = (settings) => ({
  rate: String(settings.platform_fee_rate ?? settings.commission_rate ?? 5),
  graceDays: String(
    settings.platform_fee_grace_days ?? settings.business_commission_grace_days ?? 7
  ),
  autoSuspend: settings.platform_fee_auto_suspend !== false,
  maxActive: String(settings.driver_max_active_orders ?? "3"),
  stallTimeout: String(settings.driver_stall_timeout_minutes ?? "30"),
  offerTimeout: String(settings.driver_offer_timeout_minutes ?? "10"),
  orderMaxItems: String(settings.order_max_items ?? "10"),
  baseLimit: String(settings.reputation?.base_limit ?? 125),
  maxOrder: String(settings.reputation?.max_order ?? 1000),
  loyaltyOrders: String(settings.loyalty_coupon_orders ?? "5"),
  lateNightEnabled: settings.late_night_modal_enabled !== false,
  lateNightTitle: settings.late_night_modal_title ?? "¿Te lo llevamos de la tienda?",
  lateNightBody: settings.late_night_modal_body ?? DEFAULT_LATE_NIGHT_BODY,
  lateNightCta: settings.late_night_modal_cta ?? "Abrir tienda de abarrotes",
  lateNightBusinessSlug:
    settings.late_night_modal_business_slug ?? "tiendita-abarrotes",
});

const SettingsPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [rate, setRate] = useState("0");
  const [graceDays, setGraceDays] = useState("7");
  const [autoSuspend, setAutoSuspend] = useState(true);
  const [maxActive, setMaxActive] = useState("3");
  const [stallTimeout, setStallTimeout] = useState("30");
  const [offerTimeout, setOfferTimeout] = useState("10");
  const [orderMaxItems, setOrderMaxItems] = useState("10");
  const [reputation, setReputation] = useState({ baseLimit: "125", maxOrder: "1000" });
  const [loyaltyOrders, setLoyaltyOrders] = useState("5");
  const [lateNightEnabled, setLateNightEnabled] = useState(true);
  const [lateNightTitle, setLateNightTitle] = useState("¿Te lo llevamos de la tienda?");
  const [lateNightBody, setLateNightBody] = useState(DEFAULT_LATE_NIGHT_BODY);
  const [lateNightCta, setLateNightCta] = useState("Abrir tienda de abarrotes");
  const [lateNightBusinessSlug, setLateNightBusinessSlug] = useState("tiendita-abarrotes");
  const [saving, setSaving] = useState(false);
  const [baseline, setBaseline] = useState(null);
  const initializedRef = useRef(false);

  const { data: settings, isLoading } = useQuery({
    queryKey: ["super", "settings"],
    queryFn: () => superSettingsService.get(),
  });

  const { data: businesses } = useQuery({
    queryKey: ["super", "businesses"],
    queryFn: () => businessService.list(),
  });

  useEffect(() => {
    if (!settings || initializedRef.current) return;
    initializedRef.current = true;
    const values = settingsToValues(settings);
    setRate(values.rate);
    setGraceDays(values.graceDays);
    setAutoSuspend(values.autoSuspend);
    setMaxActive(values.maxActive);
    setStallTimeout(values.stallTimeout);
    setOfferTimeout(values.offerTimeout);
    setOrderMaxItems(values.orderMaxItems);
    setReputation({ baseLimit: values.baseLimit, maxOrder: values.maxOrder });
    setLoyaltyOrders(values.loyaltyOrders);
    setLateNightEnabled(values.lateNightEnabled);
    setLateNightTitle(values.lateNightTitle);
    setLateNightBody(values.lateNightBody);
    setLateNightCta(values.lateNightCta);
    setLateNightBusinessSlug(values.lateNightBusinessSlug);
    setBaseline(values);
  }, [settings]);

  const currentValues = {
    rate,
    graceDays,
    autoSuspend,
    maxActive,
    stallTimeout,
    offerTimeout,
    orderMaxItems,
    baseLimit: reputation.baseLimit,
    maxOrder: reputation.maxOrder,
    loyaltyOrders,
    lateNightEnabled,
    lateNightTitle,
    lateNightBody,
    lateNightCta,
    lateNightBusinessSlug,
  };
  const hasChanges =
    baseline !== null && JSON.stringify(currentValues) !== JSON.stringify(baseline);

  const save = async () => {
    const parsedRate = parseFloat(rate);
    if (Number.isNaN(parsedRate) || parsedRate < 0 || parsedRate > 100) {
      return push("La comisión de Aytencargo debe estar entre 0 y 100", "error");
    }
    const parsedGraceDays = parseInt(graceDays, 10);
    if (!Number.isInteger(parsedGraceDays) || parsedGraceDays < 0 || parsedGraceDays > 365) {
      return push("Los días de gracia deben estar entre 0 y 365", "error");
    }
    const parsedMax = parseInt(maxActive, 10);
    if (!Number.isInteger(parsedMax) || parsedMax < 1 || parsedMax > 50) {
      return push("El tope de entregas activas debe estar entre 1 y 50", "error");
    }
    const parsedTimeout = parseInt(stallTimeout, 10);
    if (!Number.isInteger(parsedTimeout) || parsedTimeout < 5 || parsedTimeout > 1440) {
      return push("El tiempo límite debe estar entre 5 y 1440 minutos", "error");
    }
    const parsedMaxItems = parseInt(orderMaxItems, 10);
    if (!Number.isInteger(parsedMaxItems) || parsedMaxItems < 1 || parsedMaxItems > 1000) {
      return push("El máximo de artículos por pedido debe estar entre 1 y 1000", "error");
    }
    const parsedOfferTimeout = parseInt(offerTimeout, 10);
    if (!Number.isInteger(parsedOfferTimeout) || parsedOfferTimeout < 1 || parsedOfferTimeout > 1440) {
      return push("El tiempo para aceptar una solicitud debe estar entre 1 y 1440 minutos", "error");
    }
    const parsedBaseLimit = parseFloat(reputation.baseLimit);
    if (Number.isNaN(parsedBaseLimit) || parsedBaseLimit < 0 || parsedBaseLimit > 1000000) {
      return push("El límite inicial debe estar entre 0 y 1000000", "error");
    }
    const parsedMaxOrder = parseFloat(reputation.maxOrder);
    if (Number.isNaN(parsedMaxOrder) || parsedMaxOrder <= 0 || parsedMaxOrder > 1000000) {
      return push("El tope máximo de compra debe ser mayor a 0 y hasta 1000000", "error");
    }
    if (parsedBaseLimit > parsedMaxOrder) {
      return push("El límite inicial no puede superar el tope máximo de compra", "error");
    }
    const parsedLoyalty = parseInt(loyaltyOrders, 10);
    if (!Number.isInteger(parsedLoyalty) || parsedLoyalty < 1 || parsedLoyalty > 1000) {
      return push("El cupón de lealtad debe otorgarse cada 1 a 1000 entregas", "error");
    }
    const modalTitle = lateNightTitle.trim();
    if (!modalTitle || modalTitle.length > 120) {
      return push("El título del modal debe tener entre 1 y 120 caracteres", "error");
    }
    const modalBody = lateNightBody.trim();
    if (!modalBody || modalBody.length > 2000) {
      return push("El texto del modal debe tener entre 1 y 2000 caracteres", "error");
    }
    const modalCta = lateNightCta.trim();
    if (!modalCta || modalCta.length > 60) {
      return push("El texto del botón debe tener entre 1 y 60 caracteres", "error");
    }
    const modalBusinessSlug = lateNightBusinessSlug.trim().toLowerCase();
    if (modalBusinessSlug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(modalBusinessSlug)) {
      return push("El slug del negocio no es válido", "error");
    }

    const applied = {
      ...currentValues,
      lateNightTitle: modalTitle,
      lateNightBody: modalBody,
      lateNightCta: modalCta,
      lateNightBusinessSlug: modalBusinessSlug,
    };
    setSaving(true);
    try {
      await superSettingsService.update({
        platform_fee_rate: parsedRate,
        platform_fee_grace_days: parsedGraceDays,
        platform_fee_auto_suspend: autoSuspend,
        order_max_items: parsedMaxItems,
        driver_max_active_orders: parsedMax,
        driver_stall_timeout_minutes: parsedTimeout,
        driver_offer_timeout_minutes: parsedOfferTimeout,
        reputation_base_limit: parsedBaseLimit,
        reputation_max_order: parsedMaxOrder,
        loyalty_coupon_orders: parsedLoyalty,
        late_night_modal_enabled: lateNightEnabled,
        late_night_modal_title: modalTitle,
        late_night_modal_body: modalBody,
        late_night_modal_cta: modalCta,
        late_night_modal_business_slug: modalBusinessSlug,
      });
      queryClient.invalidateQueries({ queryKey: ["super", "settings"] });
      queryClient.invalidateQueries({ queryKey: ["config"] });
      queryClient.invalidateQueries({ queryKey: ["late-night-modal"] });
      queryClient.invalidateQueries({ queryKey: ["driver"] });
      queryClient.invalidateQueries({ queryKey: ["me"] });
      setLateNightTitle(modalTitle);
      setLateNightBody(modalBody);
      setLateNightCta(modalCta);
      setLateNightBusinessSlug(modalBusinessSlug);
      setBaseline(applied);
      push("Ajustes actualizados", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return <div className="h-32 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />;
  }

  const inputClass =
    "w-full px-3 py-2 rounded-ate-sm border border-ate-border bg-ate-bg-badge text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong";

  const businessOptions = businesses || [];
  const selectedBusiness = businessOptions.find(
    (item) => item.slug === lateNightBusinessSlug
  );
  const hasCurrentBusinessOption = businessOptions.some(
    (item) => item.slug === lateNightBusinessSlug
  );

  return (
    <div className="pb-24 lg:pb-28 space-y-4 lg:grid lg:grid-cols-2 lg:gap-4 lg:items-start lg:space-y-0">
      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <div className="flex items-center gap-2 mb-3">
          <Percent size={16} className="text-ate-text-secondary" />
          <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">
            Precio al público y comisión
          </h2>
        </div>
        <p className="text-ate-xs text-ate-text-secondary mt-0 mb-3">
          Los productos se muestran a <strong>precio base</strong>. La comisión de Aytencargo se
          cobra al cumplidor (repartidor en Aytencargo o negocio en autogestión) sobre el subtotal
          de productos. El cliente paga productos + servicio + comisión.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Comisión Aytencargo (%)
            </span>
            <input
              type="number"
              min="0"
              max="100"
              step="0.5"
              inputMode="decimal"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              className={inputClass}
            />
            <span className="block text-ate-2xs text-ate-text-hint mt-1">
              0% = sin comisión. Aplica igual a Aytencargo y autogestión.
            </span>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3 mt-3">
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Días de gracia
            </span>
            <input
              type="number"
              min="0"
              max="365"
              step="1"
              inputMode="numeric"
              value={graceDays}
              onChange={(e) => setGraceDays(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-ate-sm border border-ate-border bg-ate-bg-badge px-3 py-2">
            <span className="text-ate-xs font-medium text-ate-text-secondary">
              Suspender por mora
            </span>
            <input
              type="checkbox"
              checked={autoSuspend}
              onChange={(e) => setAutoSuspend(e.target.checked)}
            />
          </label>
        </div>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <div className="flex items-center gap-2 mb-3">
          <Gift size={16} className="text-ate-text-secondary" />
          <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">Cupón de lealtad</h2>
        </div>
        <p className="text-ate-xs text-ate-text-secondary mt-0 mb-3">
          Cada N pedidos entregados, el cliente recibe un cupón de <strong>envío gratis</strong> (la
          comisión sí se cobra). Se activa o desactiva el cupón en <strong>Cupones</strong>.
        </p>
        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Entregas para otorgarlo
          </span>
          <input
            type="number"
            min="1"
            max="1000"
            step="1"
            inputMode="numeric"
            value={loyaltyOrders}
            onChange={(e) => setLoyaltyOrders(e.target.value)}
            className="w-32 px-3 py-2 rounded-ate-sm border border-ate-border bg-ate-bg-badge text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong"
          />
        </label>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <div className="flex items-center gap-2 mb-3">
          <Star size={16} className="text-ate-text-secondary" />
          <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">Reputación</h2>
        </div>
        <p className="text-ate-xs text-ate-text-secondary mt-0 mb-3">
          Límite de compra según el nivel del cliente. El límite sube $25 por nivel.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Límite inicial (nivel 0)
            </span>
            <input
              type="number"
              min="0"
              max="1000000"
              step="1"
              inputMode="decimal"
              value={reputation.baseLimit}
              onChange={(e) => setReputation((prev) => ({ ...prev, baseLimit: e.target.value }))}
              className={inputClass}
            />
            <span className="block text-ate-2xs text-ate-text-hint mt-1">
              Saldo máximo para clientes que recién comienzan.
            </span>
          </label>
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Tope máximo de compra
            </span>
            <input
              type="number"
              min="1"
              max="1000000"
              step="1"
              inputMode="decimal"
              value={reputation.maxOrder}
              onChange={(e) => setReputation((prev) => ({ ...prev, maxOrder: e.target.value }))}
              className={inputClass}
            />
            <span className="block text-ate-2xs text-ate-text-hint mt-1">
              Límite máximo absoluto, sin importar el nivel.
            </span>
          </label>
        </div>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <div className="flex items-center gap-2 mb-3">
          <Route size={16} className="text-ate-text-secondary" />
          <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">Envío</h2>
        </div>
        <p className="text-ate-xs text-ate-text-secondary mt-0 mb-3">
          El precio de entrega lo define cada repartidor según su zona. Aquí solo se limita el
          número de artículos por pedido.
        </p>
        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Máximo de artículos por pedido
          </span>
          <input
            type="number"
            min="1"
            max="1000"
            step="1"
            inputMode="numeric"
            value={orderMaxItems}
            onChange={(e) => setOrderMaxItems(e.target.value)}
            className={inputClass}
          />
          <span className="block text-ate-2xs text-ate-text-hint mt-1">
            Suma de cantidades permitida en un solo pedido.
          </span>
        </label>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <div className="flex items-center gap-2 mb-3">
          <Truck size={16} className="text-ate-text-secondary" />
          <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">Repartidores</h2>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Entregas activas por repartidor
            </span>
            <input
              type="number"
              min="1"
              max="50"
              step="1"
              inputMode="numeric"
              value={maxActive}
              onChange={(e) => setMaxActive(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Minutos sin avance (timeout)
            </span>
            <input
              type="number"
              min="5"
              max="1440"
              step="5"
              inputMode="numeric"
              value={stallTimeout}
              onChange={(e) => setStallTimeout(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Minutos para aceptar una solicitud
            </span>
            <input
              type="number"
              min="1"
              max="1440"
              step="1"
              inputMode="numeric"
              value={offerTimeout}
              onChange={(e) => setOfferTimeout(e.target.value)}
              className={inputClass}
            />
          </label>
        </div>
        <p className="text-ate-2xs text-ate-text-hint mt-2 mb-0">
          Un pedido aceptado, en tienda o en camino que no cambie de estado en ese tiempo se
          libera y el repartidor pierde 1 punto. Los pedidos ya en el domicilio no cuentan.
        </p>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <div className="flex items-center gap-2 mb-3">
          <Store size={16} className="text-ate-text-secondary" />
          <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">
            Modal de la home
          </h2>
        </div>
        <p className="text-ate-xs text-ate-text-secondary mt-0 mb-3">
          Aparece una vez por sesión en la página de inicio. Solo se muestra si el negocio
          enlazado está activo.
        </p>

        <label className="mb-3 flex items-center justify-between gap-3 rounded-ate-sm border border-ate-border bg-ate-bg-badge px-3 py-2">
          <span className="text-ate-xs font-medium text-ate-text-secondary">
            Mostrar modal en la home
          </span>
          <input
            type="checkbox"
            checked={lateNightEnabled}
            onChange={(event) => setLateNightEnabled(event.target.checked)}
          />
        </label>

        <label className="block mb-3">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Título
          </span>
          <input
            value={lateNightTitle}
            onChange={(event) => setLateNightTitle(event.target.value.slice(0, 120))}
            maxLength={120}
            className={inputClass}
          />
        </label>

        <label className="block mb-3">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Texto
          </span>
          <textarea
            value={lateNightBody}
            onChange={(event) => setLateNightBody(event.target.value.slice(0, 2000))}
            rows={4}
            maxLength={2000}
            className={`${inputClass} min-h-24 resize-y`}
          />
          <span className="block text-ate-2xs text-ate-text-hint mt-1">
            Puedes usar saltos de línea.
          </span>
        </label>

        <label className="block mb-3">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Texto del botón
          </span>
          <input
            value={lateNightCta}
            onChange={(event) => setLateNightCta(event.target.value.slice(0, 60))}
            maxLength={60}
            className={inputClass}
          />
        </label>

        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Negocio enlazado
          </span>
          <select
            value={lateNightBusinessSlug}
            onChange={(event) => setLateNightBusinessSlug(event.target.value)}
            className={inputClass}
          >
            <option value="">Sin negocio</option>
            {businessOptions.map((item) => (
              <option key={item.id} value={item.slug}>
                {item.name} · {item.slug} · {item.active ? "Activo" : "Inactivo"}
              </option>
            ))}
            {lateNightBusinessSlug && !hasCurrentBusinessOption && (
              <option value={lateNightBusinessSlug}>
                {lateNightBusinessSlug} · No encontrado
              </option>
            )}
          </select>
          {selectedBusiness && !selectedBusiness.active && (
            <span className="block text-ate-2xs text-ate-amber mt-1">
              El modal no se mostrará hasta que el negocio esté activo.
            </span>
          )}
        </label>
      </section>

      <ApplyChangesBar visible={hasChanges} saving={saving} onApply={save} />
    </div>
  );
};

export default SettingsPage;
