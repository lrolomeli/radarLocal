import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, PackageCheck, PackageX } from "lucide-react";
import { orderService } from "../../services/orderService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import SuperOrderCard from "../../components/orders/SuperOrderCard.jsx";
import UnfulfilledModal from "../../components/orders/UnfulfilledModal.jsx";

const SuperOrderDetailPage = () => {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [unfulfilling, setUnfulfilling] = useState(false);

  const { data: order, isLoading, isError, error } = useQuery({
    queryKey: ["orders", "super", "detail", id],
    queryFn: () => orderService.superGet(id),
  });

  useOrderEvents();

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["orders", "super"] });

  const run = async (action, successMessage) => {
    try {
      await action(order.id);
      push(successMessage, "success");
      refresh();
    } catch (err) {
      push(err.message, "error", 6000);
    }
  };

  if (isLoading) {
    return (
      <div className="pb-10">
        <div className="h-40 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="pb-10">
        <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-8 text-center">
          <p className="text-ate-sm text-ate-text-secondary m-0">
            {error?.message || "No encontramos este pedido."}
          </p>
          <Link
            to="/super/ordenes"
            className="inline-block mt-4 rounded-ate-lg bg-ate-black text-white text-ate-sm font-semibold px-4 ue-touch-target leading-[3rem] no-underline"
          >
            Volver a órdenes
          </Link>
        </div>
      </div>
    );
  }

  const actions = [];
  if (order.status === "pending") {
    actions.push(
      <button
        key="accept"
        type="button"
        onClick={() => run(orderService.accept, "Pedido aceptado")}
        className="flex-1 ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5"
      >
        <Check size={14} /> Aceptar
      </button>
    );
  }
  if (order.status === "accepted") {
    actions.push(
      <button
        key="deliver"
        type="button"
        onClick={() => run(orderService.deliver, "Pedido entregado")}
        className="flex-1 ue-touch-target rounded-ate-lg bg-ate-green text-white text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5"
      >
        <PackageCheck size={14} /> Entregado
      </button>
    );
  }
  if (["pending", "accepted"].includes(order.status)) {
    actions.push(
      <button
        key="unfulfilled"
        type="button"
        onClick={() => setUnfulfilling(true)}
        className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-red text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5"
      >
        <PackageX size={14} /> No surtido
      </button>
    );
  }

  return (
    <div className="pb-10">
      <Link
        to="/super/ordenes"
        className="inline-flex items-center gap-1 mb-3 text-ate-xs font-semibold text-ate-text-secondary no-underline"
      >
        <ChevronLeft size={15} /> Volver a órdenes
      </Link>

      <SuperOrderCard order={order}>{actions}</SuperOrderCard>

      {unfulfilling && (
        <UnfulfilledModal
          order={order}
          onClose={() => setUnfulfilling(false)}
          onSubmit={async (reason) => {
            await orderService.unfulfill(order.id, reason);
            push("Pedido marcado como no surtido", "success");
            refresh();
          }}
        />
      )}
    </div>
  );
};

export default SuperOrderDetailPage;
