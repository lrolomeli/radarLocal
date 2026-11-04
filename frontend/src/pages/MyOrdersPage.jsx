import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShoppingBag, Pencil, XCircle, MessageSquare } from "lucide-react";
import { orderService } from "../services/orderService.js";
import { orderRequestService } from "../services/orderRequestService.js";
import { useToast } from "../contexts/ToastContext.jsx";
import { useOrderEvents } from "../hooks/useOrderEvents.js";
import { useChatUnread } from "../hooks/useChatUnread.js";
import ChatButton from "../components/chat/ChatButton.jsx";
import ChatThreadModal from "../components/chat/ChatThreadModal.jsx";
import OrderCard from "../components/orders/OrderCard.jsx";
import OrderRequestCard from "../components/orders/OrderRequestCard.jsx";
import { ACTIVE_ORDER_STATUSES } from "../utils/orders.js";
import ModifyOrderModal from "../components/orders/ModifyOrderModal.jsx";
import EmptyState from "../ui/EmptyState.jsx";

const FINISHED_ORDER_STATUSES = ["delivered", "unfulfilled", "cancelled"];

const TABS = [
  { value: "active", label: "En curso" },
  { value: "finished", label: "Finalizados" },
  { value: "requests", label: "Solicitudes" },
];

const MyOrdersPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [searchParams] = useSearchParams();
  const [modifying, setModifying] = useState(null);
  const [chatOrder, setChatOrder] = useState(null);
  const [chatRequest, setChatRequest] = useState(null);
  const [tab, setTab] = useState(searchParams.get("tab") === "requests" ? "requests" : "active");
  const { orders: orderUnread, orderRequests: requestUnread } = useChatUnread({
    scope: "client",
  });

  useEffect(() => {
    if (searchParams.get("tab") === "requests") setTab("requests");
  }, [searchParams]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["orders", "mine"] });

  const { data: orders, isLoading } = useQuery({
    queryKey: ["orders", "mine"],
    queryFn: () => orderService.mine(),
    refetchInterval: 15000,
  });

  const { data: requests, isLoading: loadingRequests } = useQuery({
    queryKey: ["order-requests", "mine"],
    queryFn: () => orderRequestService.mine(),
    refetchInterval: 15000,
  });

  const activeOrders = (orders || []).filter((order) =>
    ACTIVE_ORDER_STATUSES.includes(order.status)
  );
  const finishedOrders = (orders || []).filter((order) =>
    FINISHED_ORDER_STATUSES.includes(order.status)
  );
  const visibleOrders = tab === "active" ? activeOrders : finishedOrders;
  const counts = {
    active: activeOrders.length,
    finished: finishedOrders.length,
    requests: (requests || []).length,
  };

  useOrderEvents({
    onEvent: (event, payload) => {
      const number = payload?.order?.order_number;
      if (event === "order_status_changed" && number) {
        push(`Tu pedido ${number} cambió de estado`, "info", 4000);
      }
      const requestNumber = payload?.request?.request_number;
      if (event === "order_request_updated" && requestNumber) {
        push(`Tu solicitud ${requestNumber} cambió de estado`, "info", 4000);
      }
    },
  });

  const cancel = async (order) => {
    if (!window.confirm(`¿Cancelar el pedido ${order.order_number}?`)) return;
    try {
      await orderService.cancel(order.id);
      push("Pedido cancelado", "success");
      refresh();
    } catch (err) {
      push(err.message, "error", 6000);
    }
  };

  const loading = tab === "requests" ? loadingRequests : isLoading;

  return (
    <div className="min-h-screen bg-ate-bg-page pb-10">
      <main className="px-4 pt-2 animate-fade-slide-up">
        <h1 className="text-ate-xl font-bold text-ate-text-primary m-0 mb-4">Mis pedidos</h1>

        <div className="flex gap-1.5 overflow-x-auto pb-3 -mb-1">
          {TABS.map((item) => {
            const count = counts[item.value] || 0;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setTab(item.value)}
                className={`shrink-0 px-3 py-1.5 rounded-ate-pill text-ate-2xs font-semibold border ${
                  tab === item.value
                    ? "bg-ate-ink text-white border-ate-black"
                    : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
                }`}
              >
                {item.label}
                {count > 0 ? ` (${count})` : ""}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-48 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
              />
            ))}
          </div>
        ) : tab === "requests" ? (
          requests?.length ? (
            <ul className="list-none p-0 m-0 space-y-3">
              {requests.map((request) => (
                <li key={request.id}>
                  <OrderRequestCard
                    request={request}
                    view="customer"
                    onChat={() => setChatRequest(request)}
                    chatUnread={requestUnread[request.id] || 0}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={MessageSquare}
              title="No tienes solicitudes."
              description="Cuando pidas algo que no está en el menú, aparecerá aquí."
              action={
                <Link
                  to="/"
                  className="inline-block rounded-ate-lg bg-ate-ink text-white text-ate-sm font-semibold px-4 ue-touch-target leading-[3rem] no-underline"
                >
                  Explorar negocios
                </Link>
              }
            />
          )
        ) : visibleOrders.length ? (
          <ul className="list-none p-0 m-0 space-y-3">
            {visibleOrders.map((order) => (
              <li key={order.id}>
                <OrderCard order={order} showBusiness showDriver showAddress showDeliveryCode customerView>
                  <ChatButton
                    onClick={() => setChatOrder(order)}
                    count={orderUnread[order.id] || 0}
                    className="flex-1"
                  />
                  {order.status === "pending" && (
                    <>
                      <button
                        type="button"
                        onClick={() => setModifying(order)}
                        className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        <Pencil size={14} /> Modificar
                      </button>
                      <button
                        type="button"
                        onClick={() => cancel(order)}
                        className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-red text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        <XCircle size={14} /> Cancelar
                      </button>
                    </>
                  )}
                  <Link
                    to={`/${order.business_slug}`}
                    className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-secondary text-ate-xs font-semibold inline-flex items-center justify-center"
                  >
                    Ver negocio
                  </Link>
                </OrderCard>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={ShoppingBag}
            title={
              tab === "active"
                ? "No tienes pedidos en curso."
                : "Todavía no tienes pedidos finalizados o cancelados."
            }
            description="Cuando hagas un pedido podrás seguirlo desde aquí."
            action={
              <Link
                to="/"
                className="inline-block rounded-ate-lg bg-ate-ink text-white text-ate-sm font-semibold px-4 ue-touch-target leading-[3rem] no-underline"
              >
                Explorar negocios
              </Link>
            }
          />
        )}
      </main>

      {modifying && (
        <ModifyOrderModal
          order={modifying}
          onClose={() => setModifying(null)}
          onSaved={refresh}
        />
      )}

      <ChatThreadModal
        open={Boolean(chatOrder)}
        reference={chatOrder ? { type: "order", referenceId: chatOrder.id } : null}
        onClose={() => setChatOrder(null)}
      />
      <ChatThreadModal
        open={Boolean(chatRequest)}
        reference={chatRequest ? { type: "order_request", referenceId: chatRequest.id } : null}
        onClose={() => setChatRequest(null)}
      />
    </div>
  );
};

export default MyOrdersPage;
