import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Percent, Truck, Store, Save, Route, Star, Gift } from "lucide-react";
import { superSettingsService } from "../../services/superSettingsService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import MapSection from "../../shared/MapSection.jsx";
import Toggle from "../../ui/Toggle.jsx";

const SettingsPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [rate, setRate] = useState("");
  const [maxActive, setMaxActive] = useState("3");
  const [stallTimeout, setStallTimeout] = useState("30");
  const [delivery, setDelivery] = useState({
    metersPerPeso: "25",
    pesoPerProduct: "1",
    pesoPerKg: "2",
  });
  const [reputation, setReputation] = useState({ baseLimit: "125", maxOrder: "1000" });
  const [office, setOffice] = useState({ address: "", latitude: "", longitude: "" });
  const [promoEnabled, setPromoEnabled] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data: settings, isLoading } = useQuery({
    queryKey: ["super", "settings"],
    queryFn: () => superSettingsService.get(),
  });

  useEffect(() => {
    if (settings?.commission_rate !== undefined) {
      setRate(String(settings.commission_rate));
    }
    if (settings?.driver_max_active_orders !== undefined) {
      setMaxActive(String(settings.driver_max_active_orders));
    }
    if (settings?.driver_stall_timeout_minutes !== undefined) {
      setStallTimeout(String(settings.driver_stall_timeout_minutes));
    }
    if (settings?.office) {
      setOffice({
        address: settings.office.address || "",
        latitude: settings.office.latitude ?? "",
        longitude: settings.office.longitude ?? "",
      });
    }
    if (settings?.delivery) {
      setDelivery({
        metersPerPeso: String(settings.delivery.meters_per_peso ?? 25),
        pesoPerProduct: String(settings.delivery.peso_per_product ?? 1),
        pesoPerKg: String(settings.delivery.peso_per_kg ?? 2),
      });
    }
    if (settings?.reputation) {
      setReputation({
        baseLimit: String(settings.reputation.base_limit ?? 125),
        maxOrder: String(settings.reputation.max_order ?? 1000),
      });
    }
    setPromoEnabled(settings?.first_order_promo_enabled === true);
  }, [settings]);

  const save = async () => {
    const parsedRate = parseFloat(rate);
    if (Number.isNaN(parsedRate) || parsedRate < 0 || parsedRate > 100) {
      return push("La comisión debe estar entre 0 y 100", "error");
    }
    const parsedMax = parseInt(maxActive, 10);
    if (!Number.isInteger(parsedMax) || parsedMax < 1 || parsedMax > 50) {
      return push("El tope de entregas activas debe estar entre 1 y 50", "error");
    }
    const parsedTimeout = parseInt(stallTimeout, 10);
    if (!Number.isInteger(parsedTimeout) || parsedTimeout < 5 || parsedTimeout > 1440) {
      return push("El tiempo límite debe estar entre 5 y 1440 minutos", "error");
    }
    const parsedMeters = parseFloat(delivery.metersPerPeso);
    if (Number.isNaN(parsedMeters) || parsedMeters <= 0 || parsedMeters > 100000) {
      return push("Los metros por peso deben ser mayores a 0 y hasta 100000", "error");
    }
    const parsedPerProduct = parseFloat(delivery.pesoPerProduct);
    if (Number.isNaN(parsedPerProduct) || parsedPerProduct < 0 || parsedPerProduct > 10000) {
      return push("El precio por producto debe estar entre 0 y 10000", "error");
    }
    const parsedPerKg = parseFloat(delivery.pesoPerKg);
    if (Number.isNaN(parsedPerKg) || parsedPerKg < 0 || parsedPerKg > 10000) {
      return push("El precio por kilo debe estar entre 0 y 10000", "error");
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

    setSaving(true);
    try {
      await superSettingsService.update({
        commission_rate: parsedRate,
        delivery_meters_per_peso: parsedMeters,
        delivery_peso_per_product: parsedPerProduct,
        delivery_peso_per_kg: parsedPerKg,
        driver_max_active_orders: parsedMax,
        driver_stall_timeout_minutes: parsedTimeout,
        reputation_base_limit: parsedBaseLimit,
        reputation_max_order: parsedMaxOrder,
        first_order_promo_enabled: promoEnabled,
        office_address: office.address,
        office_latitude: office.latitude,
        office_longitude: office.longitude,
      });
      queryClient.invalidateQueries({ queryKey: ["super", "settings"] });
      queryClient.invalidateQueries({ queryKey: ["config"] });
      queryClient.invalidateQueries({ queryKey: ["driver"] });
      queryClient.invalidateQueries({ queryKey: ["me"] });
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

  return (
    <div className="pb-20 space-y-4">
      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <div className="flex items-center gap-2 mb-3">
          <Percent size={16} className="text-ate-text-secondary" />
          <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">
            Precio al público y comisión
          </h2>
        </div>
        <p className="text-ate-xs text-ate-text-secondary mt-0 mb-3">
          Los productos se muestran a <strong>precio base</strong> y se agrega una línea «Servicio» =
          ceil(subtotal × comisión / 100) al final de la cuenta.
        </p>
        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Porcentaje (%)
          </span>
          <input
            type="number"
            min="0"
            max="100"
            step="0.5"
            inputMode="decimal"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            className="w-32 px-3 py-2 rounded-ate-sm border border-ate-border bg-ate-bg-badge text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong"
          />
        </label>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <Gift size={16} className="text-ate-text-secondary" />
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">Promo primera compra</h2>
          </div>
          <Toggle
            active={promoEnabled}
            onToggle={setPromoEnabled}
            label="Promo primera compra"
          />
        </div>
        <p className="text-ate-xs text-ate-text-secondary mt-0 mb-0">
          Al activarla, quien se registre obtiene <strong>envío y comisión gratis</strong> en su
          primer pedido entregado. Al apagarla se revoca para todos.
        </p>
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
          Tarifas del envío compuesto: distancia recorrida más productos del carrito.
        </p>
        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Metros por peso
          </span>
          <input
            type="number"
            min="1"
            max="100000"
            step="1"
            inputMode="decimal"
            value={delivery.metersPerPeso}
            onChange={(e) => setDelivery((prev) => ({ ...prev, metersPerPeso: e.target.value }))}
            className={inputClass}
          />
          <span className="block text-ate-2xs text-ate-text-hint mt-1">
            Cada $1 de envío cubre N metros de distancia. Ej.: 25 → $40 por km.
          </span>
        </label>
        <div className="grid grid-cols-2 gap-3 mt-3">
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Precio por producto
            </span>
            <input
              type="number"
              min="0"
              max="10000"
              step="0.5"
              inputMode="decimal"
              value={delivery.pesoPerProduct}
              onChange={(e) => setDelivery((prev) => ({ ...prev, pesoPerProduct: e.target.value }))}
              className={inputClass}
            />
            <span className="block text-ate-2xs text-ate-text-hint mt-1">
              $ por artículo (unidades no-kg).
            </span>
          </label>
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Precio por kilo
            </span>
            <input
              type="number"
              min="0"
              max="10000"
              step="0.5"
              inputMode="decimal"
              value={delivery.pesoPerKg}
              onChange={(e) => setDelivery((prev) => ({ ...prev, pesoPerKg: e.target.value }))}
              className={inputClass}
            />
            <span className="block text-ate-2xs text-ate-text-hint mt-1">
              $ por kg (productos con unidad kg).
            </span>
          </label>
        </div>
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
            Oficina de Aytencargo
          </h2>
        </div>
        <p className="text-ate-2xs text-ate-text-hint mt-0 mb-3">
          Dónde se llevan los productos de devolución. Se muestra al repartidor con enlace al mapa.
        </p>
        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Dirección
          </span>
          <input
            type="text"
            value={office.address}
            onChange={(e) => setOffice((prev) => ({ ...prev, address: e.target.value }))}
            placeholder="Calle, número, colonia"
            className={inputClass}
          />
        </label>
        <div className="grid grid-cols-2 gap-3 mt-3">
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Latitud
            </span>
            <input
              type="number"
              step="any"
              inputMode="decimal"
              value={office.latitude}
              onChange={(e) => setOffice((prev) => ({ ...prev, latitude: e.target.value }))}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Longitud
            </span>
            <input
              type="number"
              step="any"
              inputMode="decimal"
              value={office.longitude}
              onChange={(e) => setOffice((prev) => ({ ...prev, longitude: e.target.value }))}
              className={inputClass}
            />
          </label>
        </div>
        <MapSection
          values={office}
          onChange={(key, value) => setOffice((prev) => ({ ...prev, [key]: value }))}
        />
      </section>

      <button
        type="button"
        onClick={save}
        disabled={saving}
        className="w-full ue-touch-target inline-flex items-center justify-center gap-1.5 rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold disabled:opacity-50"
      >
        <Save size={15} /> {saving ? "Guardando…" : "Guardar ajustes"}
      </button>
    </div>
  );
};

export default SettingsPage;
