import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, PackageCheck, Route, XCircle } from "lucide-react";
import { driverService } from "../../services/driverService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import { useHighlightOrder } from "../../hooks/useHighlightOrder.js";
import ConfirmDialog from "../../ui/ConfirmDialog.jsx";
import FraudReportModal from "../../components/driver/FraudReportModal.jsx";
import DeliveryEarningsModal from "../../components/driver/DeliveryEarningsModal.jsx";
import DriverOrderCard, { DriverBusinessCard } from "../../components/driver/DriverOrderCard.jsx";

const ActivePage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [searchParams] = useSearchParams();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(null);
  const [reporting, setReporting] = useState(null);
  const [completed, setCompleted] = useState(null);

  const { data: orders, isLoading } = useQuery({
    queryKey: ["driver", "active"],
    queryFn: () => driverService.active(),
    refetchInterval: 15000,
  });

  const { data: profile } = useQuery({
    queryKey: ["driver", "me"],
    queryFn: () => driverService.me(),
  });

  useOrderEvents();
  useHighlightOrder(searchParams.get("order"), { ready: Boolean(orders) });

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
    run(
      () => driverService.atStoreBatch(group.business_id),
      "Marcaste la recolección en la tienda"
    );
  const onTheWay = (order) => run(() => driverService.onTheWay(order.id));
  const arrived = (order) => run(() => driverService.arrived(order.id));

  const complete = async (order) => {
    if (!code.trim()) return push("Ingresa el código del cliente", "error");
    setBusy(true);
    try {
      const delivered = await driverService.deliver(order.id, code.trim());
      setCompleted({ ...order, ...delivered });
      push("Pedido entregado", "success");
      setCode("");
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
        <Route size={24} className="mx-auto mb-2 text-ate-text-hint" />
        <p className="text-ate-sm text-ate-text-secondary m-0">No tienes una entrega activa.</p>
        <Link
          to="/repartidor/disponibles"
          className="inline-block mt-4 rounded-ate-lg bg-ate-ink text-white text-ate-sm font-semibold px-4 ue-touch-target leading-[3rem] no-underline"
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
        return (
          <section key={group.business_id ?? group.business_name} className="space-y-3">
            <DriverBusinessCard
              businessName={group.business_name}
              address={group.business_address}
            >
              {acceptedCount > 0 && (
                <button
                  type="button"
                  onClick={() => atStoreGroup(group)}
                  disabled={busy}
                  className="mt-3 w-full ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold disabled:opacity-50"
                >
                  {acceptedCount > 1
                    ? `Llegué a la tienda (${acceptedCount} pedidos)`
                    : "Llegué a la tienda"}
                </button>
              )}
            </DriverBusinessCard>

            {group.orders.map((order) => (
              <DriverOrderCard key={order.id} order={order}>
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
                    className="w-full ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold disabled:opacity-50"
                  >
                    Estoy en camino a tu domicilio
                  </button>
                )}

                {order.status === "on_the_way" && (
                  <button
                    type="button"
                    onClick={() => arrived(order)}
                    disabled={busy}
                    className="w-full ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold disabled:opacity-50"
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
                        className="h-12 flex-1 rounded-ate-lg border border-ate-border bg-ate-bg-input px-3 text-ate-sm tracking-[0.2em] text-ate-text-primary focus:border-ate-border-strong focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => complete(order)}
                        disabled={busy}
                        className="inline-flex ue-touch-target items-center gap-1.5 rounded-ate-lg bg-ate-green px-4 text-ate-sm font-bold text-white disabled:opacity-50"
                      >
                        <PackageCheck size={16} /> Entregar
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReporting(order)}
                      disabled={busy}
                      className="inline-flex w-full ue-touch-target items-center justify-center gap-1.5 rounded-ate-lg border border-ate-red/40 bg-ate-bg-card text-ate-xs font-semibold text-ate-red disabled:opacity-50"
                    >
                      <AlertTriangle size={14} /> Reportar pedido fraudulento
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setRejecting(order)}
                  disabled={busy}
                  className="inline-flex w-full ue-touch-target items-center justify-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-xs font-semibold text-ate-red disabled:opacity-50"
                >
                  <XCircle size={14} /> Rechazar
                </button>
              </DriverOrderCard>
            ))}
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
        offices={profile?.offices}
        baseLatitude={profile?.base_latitude}
        baseLongitude={profile?.base_longitude}
        onClose={() => setReporting(null)}
        onDone={() => {
          push("Reporte enviado. Lleva el producto a las oficinas de Aytencargo.", "success", 8000);
          setReporting(null);
          refresh();
        }}
      />

      <DeliveryEarningsModal order={completed} onClose={() => setCompleted(null)} />
    </div>
  );
};

export default ActivePage;
