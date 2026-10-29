import { ChevronRight, MapPin, Route, Wallet } from "lucide-react";
import { formatPrice } from "../../utils/units.js";
import { formatAddress } from "../../utils/addressFields.js";

const STATUS_LABELS = {
  accepted: "Por recoger",
  at_store: "En la tienda",
  on_the_way: "En camino",
  arrived: "En la puerta",
};

const DriverDeliverySummaryCard = ({ order, onOpen }) => {
  const customerName = [order.client_first_name, order.client_last_name]
    .filter(Boolean)
    .join(" ");
  const address = formatAddress(order);
  const earnings = order.earnings ?? order.delivery_fee ?? 0;

  return (
    <button
      type="button"
      onClick={() => onOpen(order)}
      className="w-full rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 text-left"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="block text-ate-sm font-bold text-ate-text-primary">
            {order.order_number}
          </span>
          {customerName && (
            <span className="mt-0.5 block text-ate-xs font-semibold text-ate-text-primary">
              {customerName}
            </span>
          )}
        </div>
        <span className="rounded-ate-pill bg-ate-text-link/10 px-2 py-0.5 text-ate-2xs font-semibold text-ate-text-link">
          {STATUS_LABELS[order.status] || "En reparto"}
        </span>
      </div>

      {address && (
        <span className="mt-2 flex items-start gap-1 text-ate-2xs text-ate-text-secondary">
          <MapPin size={12} className="mt-0.5 shrink-0" /> {address}
        </span>
      )}

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-ate-border pt-3">
        <div>
          <span className="block text-ate-3xs text-ate-text-hint">Cobrar</span>
          <span className="block text-ate-base font-bold text-ate-text-primary">
            {formatPrice(order.total)}
          </span>
        </div>
        <div className="text-right">
          <span className="inline-flex items-center gap-1 text-ate-3xs text-ate-text-hint">
            <Wallet size={12} /> Ganancia
          </span>
          <span className="block text-ate-sm font-bold text-ate-green">
            {formatPrice(earnings)}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-text-link">
          <Route size={14} /> Ver detalle <ChevronRight size={14} />
        </span>
      </div>
    </button>
  );
};

export default DriverDeliverySummaryCard;
