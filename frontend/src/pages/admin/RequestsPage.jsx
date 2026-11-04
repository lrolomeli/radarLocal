import { useEffect, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Inbox } from "lucide-react";
import { orderRequestService } from "../../services/orderRequestService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import { useChatUnread } from "../../hooks/useChatUnread.js";
import ChatThreadModal from "../../components/chat/ChatThreadModal.jsx";
import OrderRequestCard from "../../components/orders/OrderRequestCard.jsx";
import EmptyState from "../../ui/EmptyState.jsx";

const FILTERS = [
  { value: "pending", label: "Pendientes" },
  { value: "attended", label: "Atendidas" },
  { value: "cancelled", label: "Canceladas" },
  { value: "", label: "Todas" },
];

const AdminRequestsPage = () => {
  const { business } = useOutletContext();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const requestParam = searchParams.get("request");
  const [status, setStatus] = useState(requestParam ? "" : "pending");
  const [busy, setBusy] = useState(null);
  const [chatRequest, setChatRequest] = useState(null);
  const { orderRequests: requestUnread } = useChatUnread({
    scope: "business",
    businessId: business.id,
  });

  const { data: requests, isLoading } = useQuery({
    queryKey: ["order-requests", "admin", business.id, status],
    queryFn: () => orderRequestService.businessList(business.id, { status }),
  });

  useEffect(() => {
    if (!requestParam || !requests?.length) return;
    const element = document.getElementById(`request-${requestParam}`);
    if (element) element.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [requestParam, requests?.length]);

  useOrderEvents();

  const update = async (request, nextStatus, internalNote) => {
    setBusy(request.id);
    try {
      await orderRequestService.businessUpdateStatus(business.id, request.id, {
        status: nextStatus,
        ...(internalNote !== undefined ? { internal_note: internalNote } : {}),
      });
      push("Solicitud actualizada", "success");
      queryClient.invalidateQueries({ queryKey: ["order-requests"] });
      return true;
    } catch (err) {
      push(err.message, "error");
      return false;
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="pb-10">
      <p className="text-ate-xs text-ate-text-hint mt-0 mb-3">
        Pedidos libres de clientes que se confirman por WhatsApp o por el chat. No pasan por el
        reparto ni por la comisión de la plataforma.
      </p>

      <div className="flex gap-1.5 overflow-x-auto pb-3 -mb-1">
        {FILTERS.map((filter) => (
          <button
            key={filter.value || "all"}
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
            <div
              key={i}
              className="h-40 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
            />
          ))}
        </div>
      ) : requests?.length ? (
        <ul className="list-none p-0 m-0 space-y-3">
          {requests.map((request) => (
            <li
              key={request.id}
              id={`request-${request.id}`}
              className={
                String(request.id) === requestParam
                  ? "rounded-ate-lg ring-2 ring-ate-border-strong"
                  : "rounded-ate-lg"
              }
            >
              <OrderRequestCard
                request={request}
                view="business"
                busy={busy === request.id}
                onStatus={(nextStatus) => update(request, nextStatus)}
                onSaveNote={(note) => update(request, request.status, note)}
                onChat={() => setChatRequest(request)}
                chatUnread={requestUnread[request.id] || 0}
              />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={Inbox}
          title={status === "pending" ? "No hay solicitudes pendientes." : "Sin solicitudes."}
          description="Las solicitudes de tus clientes aparecerán aquí en cuanto las envíen."
        />
      )}

      <ChatThreadModal
        open={Boolean(chatRequest)}
        reference={
          chatRequest ? { type: "order_request", referenceId: chatRequest.id } : null
        }
        onClose={() => setChatRequest(null)}
      />
    </div>
  );
};

export default AdminRequestsPage;
