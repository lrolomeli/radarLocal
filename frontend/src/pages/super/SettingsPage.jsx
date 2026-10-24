import { lazy, Suspense, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Percent, Truck, Store, Save, Route, Star, Gift } from "lucide-react";
import { superSettingsService } from "../../services/superSettingsService.js";
import { useToast } from "../../contexts/ToastContext.jsx";

const MapSection = lazy(() => import("../../shared/MapSection.jsx"));

const SettingsPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [rate, setRate] = useState("");
  const [storeRate, setStoreRate] = useState("5");
  const [maxActive, setMaxActive] = useState("3");
  const [stallTimeout, setStallTimeout] = useState("30");
  const [orderMaxItems, setOrderMaxItems] = useState("10");
  const [blockMeters, setBlockMeters] = useState("100");
  const [blockPrice, setBlockPrice] = useState("4");
  const [reputation, setReputation] = useState({ baseLimit: "125", maxOrder: "1000" });
  const [office, setOffice] = useState({ address: "", latitude: "", longitude: "" });
  const [loyaltyOrders, setLoyaltyOrders] = useState("5");
  const [saving, setSaving] = useState(false);

  const { data: settings, isLoading } = useQuery({
    queryKey: ["super", "settings"],
    queryFn: () => superSettingsService.get(),
  });

  useEffect(() => {
    if (settings?.commission_rate !== undefined) {
      setRate(String(settings.commission_rate));
    }
    if (settings?.store_commission_rate !== undefined) {
      setStoreRate(String(settings.store_commission_rate));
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
    if (settings?.order_max_items !== undefined) {
      setOrderMaxItems(String(settings.order_max_items));
    }
    if (settings?.delivery_block_meters !== undefined) {
      setBlockMeters(String(settings.delivery_block_meters));
    }
    if (settings?.delivery_block_price !== undefined) {
      setBlockPrice(String(settings.delivery_block_price));
    }
    if (settings?.reputation) {
      setReputation({
        baseLimit: String(settings.reputation.base_limit ?? 125),
        maxOrder: String(settings.reputation.max_order ?? 1000),
      });
    }
    if (settings?.loyalty_coupon_orders !== undefined) {
      setLoyaltyOrders(String(settings.loyalty_coupon_orders));
    }
  }, [settings]);

  const save = async () => {
    const parsedRate = parseFloat(rate);
    if (Number.isNaN(parsedRate) || parsedRate < 0 || parsedRate > 100) {
      return push("La comisión debe estar entre 0 y 100", "error");
    }
    const parsedStoreRate = parseFloat(storeRate);
    if (Number.isNaN(parsedStoreRate) || parsedStoreRate < 0 || parsedStoreRate > 100) {
      return push("La comisión de venta directa debe estar entre 0 y 100", "error");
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
    const parsedBlockMeters = Number(blockMeters);
    if (!Number.isInteger(parsedBlockMeters) || parsedBlockMeters < 1 || parsedBlockMeters > 10000) {
      return push("El tamaño del bloque de envío debe ser un entero entre 1 y 10000 metros", "error");
    }
    const parsedBlockPrice = Number(blockPrice);
    if (!Number.isInteger(parsedBlockPrice) || parsedBlockPrice < 1 || parsedBlockPrice > 10000) {
      return push("El precio del bloque de envío debe ser un entero entre 1 y 10000", "error");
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

    setSaving(true);
    try {
      await superSettingsService.update({
        commission_rate: parsedRate,
        store_commission_rate: parsedStoreRate,
        order_max_items: parsedMaxItems,
        delivery_block_meters: parsedBlockMeters,
        delivery_block_price: parsedBlockPrice,
        driver_max_active_orders: parsedMax,
        driver_stall_timeout_minutes: parsedTimeout,
        reputation_base_limit: parsedBaseLimit,
        reputation_max_order: parsedMaxOrder,
        loyalty_coupon_orders: parsedLoyalty,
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
          ceil(subtotal × comisión / 100) al final de la cuenta. La comisión de venta directa aplica
          cuando el cliente elige que la tienda le entregue el pedido.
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
              className="w-full px-3 py-2 rounded-ate-sm border border-ate-border bg-ate-bg-badge text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong"
            />
          </label>
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Comisión venta directa (%)
            </span>
            <input
              type="number"
              min="0"
              max="100"
              step="0.5"
              inputMode="decimal"
              value={storeRate}
              onChange={(e) => setStoreRate(e.target.value)}
              className="w-full px-3 py-2 rounded-ate-sm border border-ate-border bg-ate-bg-badge text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong"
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
          El envío se cobra por bloques de distancia: se divide la distancia en bloques y se cobra el
          precio por bloque. El límite de artículos aplica a la suma de cantidades del pedido.
        </p>
        <div className="grid grid-cols-2 gap-3 mb-3">
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Tamaño del bloque (m)
            </span>
            <input
              type="number"
              min="1"
              max="10000"
              step="1"
              inputMode="numeric"
              value={blockMeters}
              onChange={(e) => setBlockMeters(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Precio por bloque ($)
            </span>
            <input
              type="number"
              min="1"
              max="10000"
              step="1"
              inputMode="numeric"
              value={blockPrice}
              onChange={(e) => setBlockPrice(e.target.value)}
              className={inputClass}
            />
          </label>
        </div>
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
        <Suspense
          fallback={
            <div className="h-[300px] rounded-ate-lg bg-ate-bg-badge animate-skeleton-pulse" />
          }
        >
          <MapSection
            values={office}
            onChange={(key, value) => setOffice((prev) => ({ ...prev, [key]: value }))}
          />
        </Suspense>
      </section>

      <button
        type="button"
        onClick={save}
        disabled={saving}
        className="w-full ue-touch-target inline-flex items-center justify-center gap-1.5 rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold disabled:opacity-50"
      >
        <Save size={14} /> {saving ? "Guardando…" : "Guardar ajustes"}
      </button>
    </div>
  );
};

export default SettingsPage;
