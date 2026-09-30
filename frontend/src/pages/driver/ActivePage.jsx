import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, Wallet, PackageCheck, XCircle, Route, Store, Phone, MessageCircle, AlertTriangle } from "lucide-react";
import { driverService } from "../../services/driverService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import { formatPrice } from "../../utils/units.js";
import ConfirmDialog from "../../ui/ConfirmDialog.jsx";
import FraudReportModal from "../../components/driver/FraudReportModal.jsx";

const waitFor = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const shopAddressOf = (businessAddress) =>
  businessAddress
    ? [businessAddress.street, businessAddress.ext_num, businessAddress.colonia].filter(Boolean).join(", ")
    : "";

const ActivePage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(null);
  const [reporting, setReporting] = useState(null);

  const { data: orders, isLoading } = useQuery({
    queryKey: ["driver", "active"],
    queryFn: () => driverService.active(),
  });

  const { data: profile } = useQuery({
    queryKey: ["driver", "me"],
    queryFn: () => driverService.me(),
  });

  useOrderEvents();

  const groups = useMemo(() => {
    const map = new Map();
    for (const order of orders || []) {
      const key = order.business_id ?? `b-${order.business_name}`;
      if (!map.has(key)) {
        map.set(key, {
          business_id: order.business_id,
          business_name: order.business_name,
          business_address: order.business_address,
          orders: [],
        });
      }
      map.get(key).orders.push(order);
    }
    return [...map.values()];
  }, [orders]);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["driver"] });
    queryClient.invalidateQueries({ queryKey: ["orders"] });
  };

  const run = async (action, successMessage) => {
    setBusy(true);
    try {
      await action();
      if (successMessage) push(successMessage, "success");
      refresh();
    } catch (err) {
      push(err.message, "error", 6000);
    } finally {
      setBusy(false);
    }
  };

  const reject = (order) =>
    run(async () => {
      await driverService.release(order.id);
      push("Rechazaste el pedido", "info");
      setRejecting(null);
    });

  const unfulfill = (order) =>
    run(async () => {
      await driverService.unfulfill(order.id);
    }, "Pedido marcado como no disponible");

  const atStoreGroup = (group) =>
    run(() => driverService.atStoreBatch(group.business_id), "Marcaste la recolección en la tienda");
  const onTheWay = (order) => run(() => driverService.onTheWay(order.id));
  const arrived = (order) => run(() => driverService.arrived(order.id));

  const complete = async (order) => {
    if (!code.trim()) return push("Ingresa el código del cliente", "error");
    setBusy(true);
    try {
      await driverService.deliver(order.id, code.trim());
      push("Pedido entregado", "success");
      setCode("");
      await waitFor(200);
      refresh();
    } catch (err) {
      push(err.message, "error", 6000);
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) {
    return <div className="h-40 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />;
  }

  if (!orders?.length) {
    return (
      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-8 text-center">
        <Route size={26} className="mx-auto mb-2 text-ate-text-hint" />
        <p className="text-ate-sm text-ate-text-secondary m-0">No tienes una entrega activa.</p>
        <Link
          to="/repartidor/disponibles"
          className="inline-block mt-4 rounded-ate-lg bg-ate-black text-white text-ate-sm font-semibold px-4 ue-touch-target leading-[3rem] no-underline"
        >
          Ver pedidos disponibles
        </Link>
      </div>
    );
  }

  return (
    <div className="pb-8 space-y-6">
      {groups.map((group) => {
        const acceptedCount = group.orders.filter((order) => order.status === "accepted").length;
        const shopAddress = shopAddressOf(group.business_address);
        return (
          <section key={group.business_id ?? group.business_name} className="space-y-3">
            <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-ate-sm font-bold text-ate-text-primary">
                  <Store size={15} /> {group.business_name}
                </span>
                {group.orders.length > 1 && (
                  <span className="rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold bg-ate-amber-bg text-ate-amber">
                    {group.orders.length} pedidos
                  </span>
                )}
              </div>
              {shopAddress && <span className="block text-ate-2xs text-ate-text-hint mt-0.5">{shopAddress}</span>}
              {group.business_address?.latitude && group.business_address?.longitude && (
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${group.business_address.latitude},${group.business_address.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1.5 text-ate-xs font-semibold text-ate-text-link no-underline"
                >
                  <Route size={13} /> Ir a la tienda
                </a>
              )}
              {acceptedCount > 0 && (
                <button
                  type="button"
                  onClick={() => atStoreGroup(group)}
                  disabled={busy}
                  className="mt-3 w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold disabled:opacity-50"
                >
                  {acceptedCount > 1 ? `Llegué a la tienda (${acceptedCount} pedidos)` : "Llegué a la tienda"}
                </button>
              )}
            </div>

            {group.orders.map((order) => {
              const address = [order.street, order.ext_num, order.int_num && `Int. ${order.int_num}`, order.colonia, order.city, order.zip]
                .filter(Boolean)
                .join(", ");
              const customerName = [order.client_first_name, order.client_last_name].filter(Boolean).join(" ");
              const whatsappDigits = String(order.client_phone || "").replace(/\D/g, "");
              return (
                <article key={order.id} className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-ate-sm font-bold text-ate-text-primary">{order.order_number}</span>
                    <span className="rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold bg-ate-text-link/10 text-ate-text-link">
                      {order.status === "accepted" ? "Por recoger" : "En reparto"}
                    </span>
                  </div>

                  <div className="mt-3 pt-3 border-t border-ate-border">
                    <span className="block text-ate-2xs uppercase tracking-wide text-ate-text-hint">
                      Entregar en
                    </span>
                    <span className="flex items-start gap-1.5 text-ate-sm font-semibold text-ate-text-primary mt-0.5">
                      <MapPin size={14} className="mt-0.5 shrink-0" /> {address || "Sin dirección"}
                    </span>
                    {order.notes && (
                      <span className="block text-ate-2xs text-ate-text-hint mt-1">Notas: {order.notes}</span>
                    )}
                    {order.latitude && order.longitude && (
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${order.latitude},${order.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1.5 text-ate-xs font-semibold text-ate-text-link no-underline"
                      >
                        <Route size={13} /> Ir al domicilio
                      </a>
                    )}
                    {customerName && (
                      <span className="block text-ate-xs text-ate-text-primary mt-2">Cliente: {customerName}</span>
                    )}
                    {whatsappDigits && (
                      <div className="flex items-center gap-3 mt-1">
                        <a
                          href={`tel:${whatsappDigits}`}
                          className="inline-flex items-center gap-1.5 text-ate-xs font-semibold text-ate-text-link no-underline"
                        >
                          <Phone size={13} /> {order.client_phone}
                        </a>
                        <a
                          href={`https://wa.me/52${whatsappDigits}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-ate-xs font-semibold text-ate-green no-underline"
                        >
                          <MessageCircle size={13} /> WhatsApp
                        </a>
                      </div>
                    )}
                  </div>

                  <ul className="list-none p-0 m-0 mt-3 space-y-1">
                    {(order.items || []).map((item, index) => (
                      <li key={`${item.product_id}-${index}`} className="flex justify-between gap-3 text-ate-xs">
                        <span className="text-ate-text-primary">
                          {item.quantity} {item.unit_key === "pieces" ? "pz" : item.unit_key} · {item.name}
                          {item.variant_label && (
                            <span className="block text-ate-2xs text-ate-text-hint">{item.variant_label}</span>
                          )}
                          {item.note && (
                            <span className="block text-ate-2xs text-ate-text-hint">Nota: {item.note}</span>
                          )}
                        </span>
                        <span className="text-ate-text-secondary shrink-0">{formatPrice(item.subtotal)}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-ate-border">
                    <span className="text-ate-sm font-bold text-ate-text-primary">
                      Cobrar {formatPrice(order.total)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-ate-2xs text-ate-text-hint">
                      <Wallet size={13} /> Ganancia {formatPrice(order.earnings ?? order.delivery_fee)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between mt-1 text-ate-2xs text-ate-text-hint">
                    <span>Envío {formatPrice(order.delivery_fee)}</span>
                    <span>
                      Comisión {formatPrice(order.earnings_breakdown?.commission ?? 0)}
                    </span>
                  </div>

                  <div className="mt-4 space-y-2">
                    {order.status === "accepted" && (
                      <button
                        type="button"
                        onClick={() => unfulfill(order)}
                        disabled={busy}
                        className="w-full ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-red text-ate-xs font-semibold disabled:opacity-50"
                      >
                        Lo siento, el producto no estaba disponible
                      </button>
                    )}

                    {order.status === "at_store" && (
                      <button
                        type="button"
                        onClick={() => onTheWay(order)}
                        disabled={busy}
                        className="w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold disabled:opacity-50"
                      >
                        Estoy en camino a tu domicilio
                      </button>
                    )}

                    {order.status === "on_the_way" && (
                      <button
                        type="button"
                        onClick={() => arrived(order)}
                        disabled={busy}
                        className="w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold disabled:opacity-50"
                      >
                        Estoy afuera de tu domicilio
                      </button>
                    )}

                    {order.status === "arrived" && (
                      <>
                        <div className="flex gap-2">
                          <input
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            inputMode="numeric"
                            maxLength={6}
                            placeholder="Código del cliente"
                            aria-label="Código de entrega"
                            className="flex-1 h-12 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary tracking-[0.2em] focus:outline-none focus:border-ate-border-strong"
                          />
                          <button
                            type="button"
                            onClick={() => complete(order)}
                            disabled={busy}
                            className="ue-touch-target px-4 rounded-ate-lg bg-ate-green text-white text-ate-sm font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                          >
                            <PackageCheck size={16} /> Entregar
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => setReporting(order)}
                          disabled={busy}
                          className="w-full ue-touch-target rounded-ate-lg border border-ate-red/40 bg-ate-bg-card text-ate-red text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          <AlertTriangle size={14} /> Reportar pedido fraudulento
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => setRejecting(order)}
                      disabled={busy}
                      className="w-full ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-red text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <XCircle size={14} /> Rechazar
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        );
      })}

      <ConfirmDialog
        open={Boolean(rejecting)}
        destructive
        title="¿Rechazar el pedido?"
        message={`Si rechazas ${rejecting?.order_number || "este pedido"} que ya aceptaste, se afectará tu reputación: perderás 1 punto/nivel. Si estás en nivel 0, quedarás bloqueado para recibir pedidos temporalmente.`}
        confirmLabel="Sí, rechazar"
        cancelLabel="No, continuar"
        onCancel={() => setRejecting(null)}
        onConfirm={() => reject(rejecting)}
      />

      <FraudReportModal
        open={Boolean(reporting)}
        order={reporting}
        office={profile?.office}
        onClose={() => setReporting(null)}
        onDone={() => {
          push("Reporte enviado. Lleva el producto a las oficinas de Aytencargo.", "success", 8000);
          setReporting(null);
          refresh();
        }}
      />
    </div>
  );
};

export default ActivePage;
