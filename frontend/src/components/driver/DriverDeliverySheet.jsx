import {
  AlertTriangle,
  Check,
  PackageCheck,
  X,
  XCircle,
} from "lucide-react";
import Sheet from "../../ui/Sheet.jsx";
import DriverOrderCard from "./DriverOrderCard.jsx";

const DriverDeliverySheet = ({
  order,
  open,
  code,
  onCodeChange,
  busy,
  onClose,
  onAtStore,
  onTheWay,
  onArrived,
  onDeliver,
  onUnfulfill,
  onReport,
  onReject,
}) => {
  if (!open || !order) return null;

  return (
    <Sheet
      open
      onClose={onClose}
      label={`Detalle de ${order.order_number}`}
      zIndex={700}
      panelClassName="p-4 pb-8 overflow-y-auto"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="text-ate-sm font-bold text-ate-text-primary">
          {order.order_number}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalle"
          className="ue-touch-target grid h-11 w-11 place-items-center rounded-ate-full bg-ate-bg-card text-ate-text-primary border border-ate-border"
        >
          <X size={18} />
        </button>
      </div>

      <DriverOrderCard order={order}>
        {order.status === "accepted" && (
          <>
            <button
              type="button"
              onClick={() => onAtStore(order.business_id)}
              disabled={busy}
              className="w-full ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold disabled:opacity-50"
            >
              Llegué a la tienda
            </button>
            <button
              type="button"
              onClick={() => onUnfulfill(order)}
              disabled={busy}
              className="w-full ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-red text-ate-xs font-semibold disabled:opacity-50"
            >
              Lo siento, el producto no estaba disponible
            </button>
          </>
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
            onClick={() => onArrived(order)}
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
                onChange={(e) => onCodeChange(e.target.value)}
                inputMode="numeric"
                maxLength={6}
                placeholder="Código del cliente"
                aria-label="Código de entrega"
                className="h-12 flex-1 rounded-ate-lg border border-ate-border bg-ate-bg-input px-3 text-ate-sm tracking-[0.2em] text-ate-text-primary focus:border-ate-border-strong focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onDeliver(order)}
                disabled={busy}
                className="inline-flex ue-touch-target items-center gap-1.5 rounded-ate-lg bg-ate-green px-4 text-ate-sm font-bold text-white disabled:opacity-50"
              >
                <PackageCheck size={16} /> Entregar
              </button>
            </div>
            <button
              type="button"
              onClick={() => onReport(order)}
              disabled={busy}
              className="inline-flex w-full ue-touch-target items-center justify-center gap-1.5 rounded-ate-lg border border-ate-red/40 bg-ate-bg-card text-ate-xs font-semibold text-ate-red disabled:opacity-50"
            >
              <AlertTriangle size={14} /> Reportar pedido fraudulento
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => onReject(order)}
          disabled={busy}
          className="inline-flex w-full ue-touch-target items-center justify-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-xs font-semibold text-ate-red disabled:opacity-50"
        >
          <XCircle size={14} /> Rechazar
        </button>
      </DriverOrderCard>

      {order.status === "arrived" && (
        <p className="mt-3 flex items-center justify-center gap-1 text-ate-2xs text-ate-text-hint">
          <Check size={12} /> Pide el código al cliente antes de entregar.
        </p>
      )}
    </Sheet>
  );
};

export default DriverDeliverySheet;
