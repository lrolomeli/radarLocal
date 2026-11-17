import { useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PackageX, Inbox } from "lucide-react";
import { orderService } from "../../services/orderService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import { useHighlightOrder } from "../../hooks/useHighlightOrder.js";
import { useChatUnread } from "../../hooks/useChatUnread.js";
import ChatButton from "../../components/chat/ChatButton.jsx";
import ChatThreadModal from "../../components/chat/ChatThreadModal.jsx";
import OrderCard from "../../components/orders/OrderCard.jsx";
import UnfulfilledModal from "../../components/orders/UnfulfilledModal.jsx";

const FILTERS = [
  { value: "", label: "Todos" },
  { value: "pending", label: "Pendientes" },
  { value: "accepted", label: "En reparto" },
  { value: "delivered", label: "Entregados" },
  { value: "unfulfilled", label: "No surtidos" },
];

const AdminOrdersPage = () => {
  const { business } = useOutletContext();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState("");
  const [unfulfilling, setUnfulfilling] = useState(null);
  const [advancing, setAdvancing] = useState(null);
  const [chatOrder, setChatOrder] = useState(null);
  const { orders: orderUnread } = useChatUnread({
    scope: "business",
    businessId: business.id,
  });

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["orders", "admin", business.id] });

  const { data: orders, isLoading } = useQuery({
    queryKey: ["orders", "admin", business.id, status],
    queryFn: () => orderService.businessOrders(business.id, { status }),
  });

  useOrderEvents();
  useHighlightOrder(searchParams.get("order"), { ready: Boolean(orders) });

  const advance = async (order, nextStatus) => {
    setAdvancing(`${order.id}:${nextStatus}`);
    try {
      await orderService.businessAdvanceStatus(business.id, order.id, nextStatus);
      push("Pedido actualizado", "success");
      refresh();
    } catch (err) {
      push(err.message, "error");
    } finally {
      setAdvancing(null);
    }
  };

  return (
    <div className="pb-10">
      <p className="text-ate-xs text-ate-text-hint mt-0 mb-3">
        Tú gestionas los pedidos de pickup y de domicilio propio del negocio. No hay repartidores
        de Aytencargo en este flujo.
      </p>

      <div className="flex gap-1.5 overflow-x-auto pb-3 -mb-1">
        {FILTERS.map((filter) => (
          <button
            key={filter.value}
            type="button"
            onClick={() => setStatus(filter.value)}
            className={`shrink-0 px-3 py-1.5 rounded-ate-pill text-ate-2xs font-semibold border ${
              status === filter.value
                ? "bg-ate-ink text-white border-ate-black"
                : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
            }`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <div key={i} className="h-48 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
          ))}
        </div>
      ) : orders?.length ? (
        <ul className="list-none p-0 m-0 space-y-3">
          {orders.map((order) => (
            <li key={order.id} id={`order-${order.id}`} className="rounded-ate-lg">
              <OrderCard
                order={order}
                showAddress
                highlight={
                  order.status === "pending" &&
                  ["store", "pickup", "delivery"].includes(order.fulfillment_channel)
                }
              >
                <ChatButton
                  onClick={() => setChatOrder(order)}
                  count={orderUnread[order.id] || 0}
                  className="flex-1"
                />
                {["store", "pickup", "delivery"].includes(order.fulfillment_channel) &&
                  order.status === "pending" && (
                  <button
                    type="button"
                    onClick={() => advance(order, "accepted")}
                    disabled={advancing === `${order.id}:accepted`}
                    className="flex-1 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    Aceptar
                  </button>
                )}
                {order.fulfillment_channel === "store" && order.status === "accepted" && (
                  <button
                    type="button"
                    onClick={() => advance(order, "on_the_way")}
                    disabled={advancing === `${order.id}:on_the_way`}
                    className="flex-1 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    En camino
                  </button>
                )}
                {order.fulfillment_channel === "store" &&
                  ["accepted", "on_the_way"].includes(order.status) && (
                    <button
                      type="button"
                      onClick={() => advance(order, "delivered")}
                      disabled={advancing === `${order.id}:delivered`}
                      className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      Entregado
                    </button>
                  )}
                {order.fulfillment_channel === "pickup" && order.status === "accepted" && (
                  <button
                    type="button"
                    onClick={() => advance(order, "ready")}
                    disabled={advancing === `${order.id}:ready`}
                    className="flex-1 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    Listo
                  </button>
                )}
                {order.fulfillment_channel === "pickup" && order.status === "ready" && (
                  <button
                    type="button"
                    onClick={() => advance(order, "delivered")}
                    disabled={advancing === `${order.id}:delivered`}
                    className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    Entregado
                  </button>
                )}
                {order.fulfillment_channel === "delivery" && order.status === "accepted" && (
                  <button
                    type="button"
                    onClick={() => advance(order, "out_for_delivery")}
                    disabled={advancing === `${order.id}:out_for_delivery`}
                    className="flex-1 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    En camino
                  </button>
                )}
                {order.fulfillment_channel === "delivery" &&
                  order.status === "out_for_delivery" && (
                    <button
                      type="button"
                      onClick={() => advance(order, "delivered")}
                      disabled={advancing === `${order.id}:delivered`}
                      className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      Entregado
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
              </OrderCard>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-8 text-center">
          <Inbox size={24} className="mx-auto mb-2 text-ate-text-hint" />
          <p className="text-ate-sm text-ate-text-secondary m-0">Sin pedidos por ahora.</p>
        </div>
      )}

      {unfulfilling && (
        <UnfulfilledModal
          order={unfulfilling}
          onClose={() => setUnfulfilling(null)}
          onSubmit={async (reason) => {
            await orderService.businessUnfulfill(business.id, unfulfilling.id, reason);
            push("Pedido marcado como no surtido", "success");
            refresh();
          }}
        />
      )}

      <ChatThreadModal
        open={Boolean(chatOrder)}
        reference={chatOrder ? { type: "order", referenceId: chatOrder.id } : null}
        onClose={() => setChatOrder(null)}
      />
    </div>
  );
};

export default AdminOrdersPage;
