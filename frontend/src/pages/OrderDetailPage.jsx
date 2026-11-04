import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, XCircle } from "lucide-react";
import { orderService } from "../services/orderService.js";
import { useToast } from "../contexts/ToastContext.jsx";
import { useBack } from "../hooks/useBack.js";
import { useOrderEvents } from "../hooks/useOrderEvents.js";
import { useChatUnread } from "../hooks/useChatUnread.js";
import ChatButton from "../components/chat/ChatButton.jsx";
import ChatThreadModal from "../components/chat/ChatThreadModal.jsx";
import OrderCard from "../components/orders/OrderCard.jsx";
import ModifyOrderModal from "../components/orders/ModifyOrderModal.jsx";
import DriverRatingCard from "../components/orders/DriverRatingCard.jsx";

const OrderDetailPage = () => {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const goBack = useBack();
  const [modifying, setModifying] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const { orders: orderUnread } = useChatUnread({ scope: "client" });

  const {
    data: order,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["orders", "detail", id],
    queryFn: () => orderService.get(id),
  });

  useOrderEvents();

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["orders", "detail", id] });

  const cancel = async () => {
    if (!window.confirm(`¿Cancelar el pedido ${order.order_number}?`)) return;
    try {
      await orderService.cancel(order.id);
      push("Pedido cancelado", "success");
      refresh();
    } catch (err) {
      push(err.message, "error", 6000);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-ate-bg-page px-4 pt-2">
        <div className="h-40 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="min-h-screen bg-ate-bg-page px-4 pt-2">
        <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-8 text-center">
          <p className="text-ate-sm text-ate-text-secondary m-0">
            {error?.message || "No encontramos este pedido."}
          </p>
          <button
            type="button"
            onClick={goBack}
            className="mt-4 rounded-ate-lg bg-ate-ink text-white text-ate-sm font-semibold px-4 ue-touch-target"
          >
            Volver
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ate-bg-page pb-10">
      <main className="px-4 pt-2 animate-fade-slide-up">
        <OrderCard order={order} showBusiness showDriver showAddress showDeliveryCode showProgress customerView>
          <ChatButton
            onClick={() => setChatOpen(true)}
            count={orderUnread[order.id] || 0}
            className="flex-1"
          />
          {order.status === "pending" && (
            <>
              <button
                type="button"
                onClick={() => setModifying(true)}
                className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Pencil size={14} /> Modificar
              </button>
              <button
                type="button"
                onClick={cancel}
                className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-red text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <XCircle size={14} /> Cancelar
              </button>
            </>
          )}
        </OrderCard>

        <DriverRatingCard order={order} />
      </main>

      {modifying && (
        <ModifyOrderModal order={order} onClose={() => setModifying(false)} onSaved={refresh} />
      )}

      <ChatThreadModal
        open={chatOpen}
        reference={{ type: "order", referenceId: order.id }}
        onClose={() => setChatOpen(false)}
      />
    </div>
  );
};

export default OrderDetailPage;
