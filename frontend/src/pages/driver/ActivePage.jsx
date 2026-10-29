import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Route } from "lucide-react";
import { driverService } from "../../services/driverService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import ConfirmDialog from "../../ui/ConfirmDialog.jsx";
import FraudReportModal from "../../components/driver/FraudReportModal.jsx";
import DeliveryEarningsModal from "../../components/driver/DeliveryEarningsModal.jsx";
import { DriverBusinessCard } from "../../components/driver/DriverOrderCard.jsx";
import DriverDeliverySummaryCard from "../../components/driver/DriverDeliverySummaryCard.jsx";
import DriverDeliverySheet from "../../components/driver/DriverDeliverySheet.jsx";

const ActivePage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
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

  const requestedOrderId = searchParams.get("order");
  useEffect(() => {
    if (!requestedOrderId || !orders?.length) return;
    const exists = orders.some((order) => String(order.id) === String(requestedOrderId));
    if (exists) setSelectedId(Number(requestedOrderId));
  }, [orders, requestedOrderId]);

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

  const selectedOrder = orders?.find((order) => order.id === selectedId) || null;

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["driver"] });
    queryClient.invalidateQueries({ queryKey: ["orders"] });
  };

  const closeSheet = () => {
    setSelectedId(null);
    setCode("");
    if (requestedOrderId) setSearchParams({}, { replace: true });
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

  const atStoreGroup = (businessId) =>
    run(
      () => driverService.atStoreBatch(businessId),
      "Marcaste la recolección en la tienda"
    );

  const reject = async (order) => {
    setBusy(true);
    try {
      await driverService.release(order.id);
      push("Rechazaste el pedido", "info");
      setRejecting(null);
      closeSheet();
      refresh();
    } catch (err) {
      push(err.message, "error", 6000);
    } finally {
      setBusy(false);
    }
  };

  const unfulfill = async (order) => {
    setBusy(true);
    try {
      await driverService.unfulfill(order.id);
      push("Pedido marcado como no disponible", "success");
      closeSheet();
      refresh();
    } catch (err) {
      push(err.message, "error", 6000);
    } finally {
      setBusy(false);
    }
  };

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
      closeSheet();
      refresh();
    } catch (err) {
      push(err.message, "error", 6000);
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) {
    return (
      <div className="h-40 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
    );
  }

  if (!orders?.length) {
    return (
      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-8 text-center">
        <Route size={24} className="mx-auto mb-2 text-ate-text-hint" />
        <p className="text-ate-sm text-ate-text-secondary m-0">
          No tienes una entrega activa.
        </p>
        <Link
          to="/repartidor/solicitudes"
          className="inline-block mt-4 rounded-ate-lg bg-ate-ink text-white text-ate-sm font-semibold px-4 ue-touch-target leading-[3rem] no-underline"
        >
          Ver solicitudes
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
                  onClick={() => atStoreGroup(group.business_id)}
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
              <DriverDeliverySummaryCard
                key={order.id}
                order={order}
                onOpen={(value) => setSelectedId(value.id)}
              />
            ))}
          </section>
        );
      })}

      <DriverDeliverySheet
        order={selectedOrder}
        open={Boolean(selectedOrder)}
        code={code}
        onCodeChange={setCode}
        busy={busy}
        onClose={closeSheet}
        onAtStore={atStoreGroup}
        onTheWay={onTheWay}
        onArrived={arrived}
        onDeliver={complete}
        onUnfulfill={unfulfill}
        onReport={setReporting}
        onReject={setRejecting}
      />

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
          closeSheet();
          refresh();
        }}
      />

      <DeliveryEarningsModal order={completed} onClose={() => setCompleted(null)} />
    </div>
  );
};

export default ActivePage;
