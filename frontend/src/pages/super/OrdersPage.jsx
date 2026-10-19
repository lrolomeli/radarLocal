import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, PackageCheck, PackageX, Inbox } from "lucide-react";
import { orderService } from "../../services/orderService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import { useHighlightOrder } from "../../hooks/useHighlightOrder.js";
import SuperOrderCard from "../../components/orders/SuperOrderCard.jsx";
import UnfulfilledModal from "../../components/orders/UnfulfilledModal.jsx";

const FILTERS = [
  { value: "active", label: "Activas", active: true },
  { value: "pending", label: "Pendientes", status: "pending" },
  {
    value: "in_progress",
    label: "En reparto",
    status: "accepted,at_store,on_the_way,arrived",
  },
  { value: "delivered", label: "Entregados", status: "delivered" },
  { value: "unfulfilled", label: "No surtidos", status: "unfulfilled" },
  { value: "cancelled", label: "Cancelados", status: "cancelled" },
  { value: "all", label: "Todas" },
];

const SuperOrdersPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [searchParams] = useSearchParams();
  const [filter, setFilter] = useState(FILTERS[0]);
  const [unfulfilling, setUnfulfilling] = useState(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["orders", "super"] });

  const { data: orders, isLoading } = useQuery({
    queryKey: ["orders", "super", filter.value],
    queryFn: () =>
      orderService.superList({
        active: filter.active,
        status: filter.status,
      }),
    refetchInterval: 15000,
  });

  useHighlightOrder(searchParams.get("order"), { ready: Boolean(orders) });

  useOrderEvents({
    onEvent: (event, payload) => {
      const number = payload?.order?.order_number;
      if (event === "order_created" && number) push(`Nuevo pedido ${number}`, "info", 4000);
    },
  });

  const run = async (action, order) => {
    try {
      await action(order.id);
      refresh();
    } catch (err) {
      push(err.message, "error", 6000);
    }
  };

  return (
    <div className="pb-10">
      <p className="text-ate-xs text-ate-text-hint mt-0 mb-3">
        Vista global sin filtro de zona. Incluye datos completos de cliente y repartidor.
      </p>

      <div className="flex gap-1.5 overflow-x-auto pb-3 -mb-1">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setFilter(item)}
            className={`shrink-0 px-3 py-1.5 rounded-ate-pill text-ate-2xs font-semibold border ${
              filter.value === item.value
                ? "bg-ate-black text-white border-ate-black"
                : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-48 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
            />
          ))}
        </div>
      ) : orders?.length ? (
        <ul className="list-none p-0 m-0 space-y-3">
          {orders.map((order) => (
            <li key={order.id} id={`order-${order.id}`} className="rounded-ate-lg">
              <SuperOrderCard order={order}>
                {order.status === "pending" && (
                  <button
                    type="button"
                    onClick={() => run(orderService.accept, order)}
                    className="flex-1 ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Check size={14} /> Aceptar
                  </button>
                )}
                {order.status === "accepted" && (
                  <button
                    type="button"
                    onClick={() => run(orderService.deliver, order)}
                    className="flex-1 ue-touch-target rounded-ate-lg bg-ate-green text-white text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <PackageCheck size={14} /> Entregado
                  </button>
                )}
                {["pending", "accepted"].includes(order.status) && (
                  <button
                    type="button"
                    onClick={() => setUnfulfilling(order)}
                    className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-red text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <PackageX size={14} /> No surtido
                  </button>
                )}
              </SuperOrderCard>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-8 text-center">
          <Inbox size={26} className="mx-auto mb-2 text-ate-text-hint" />
          <p className="text-ate-sm text-ate-text-secondary m-0">
            {filter.value === "all" ? "Todavía no hay pedidos." : "Sin pedidos en este filtro."}
          </p>
        </div>
      )}

      {unfulfilling && (
        <UnfulfilledModal
          order={unfulfilling}
          onClose={() => setUnfulfilling(null)}
          onSubmit={async (reason) => {
            await orderService.unfulfill(unfulfilling.id, reason);
            push("Pedido marcado como no surtido", "success");
            refresh();
          }}
        />
      )}
    </div>
  );
};

export default SuperOrdersPage;
