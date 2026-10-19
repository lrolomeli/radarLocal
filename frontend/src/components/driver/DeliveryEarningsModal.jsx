import { CheckCircle2, Wallet } from "lucide-react";
import { formatPrice } from "../../utils/units.js";

const DeliveryEarningsModal = ({ order, onClose }) => {
  if (!order) return null;
  const earnings = order.earnings ?? order.delivery_fee ?? 0;
  const breakdown = order.earnings_breakdown;

  return (
    <div className="fixed inset-0 z-[700] flex items-center justify-center px-6">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Ganancia de la entrega"
        className="relative w-full max-w-[360px] rounded-ate-lg bg-ate-bg-card p-6 text-center animate-fade-slide-up"
      >
        <span className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-full bg-ate-green/10">
          <CheckCircle2 size={30} className="text-ate-green" />
        </span>
        <h2 className="m-0 text-ate-lg font-bold text-ate-text-primary">¡Entrega completada!</h2>
        <p className="mt-1 text-ate-sm text-ate-text-secondary">
          {order.order_number ? `Pedido ${order.order_number}` : "Pedido entregado"}
        </p>

        <div className="mt-4 rounded-ate-lg bg-ate-green/10 border border-ate-green/30 p-4">
          <span className="flex items-center justify-center gap-1.5 text-ate-2xs font-semibold uppercase tracking-wide text-ate-green">
            <Wallet size={14} /> Ganaste
          </span>
          <span className="mt-1 block text-ate-3xl font-bold text-ate-green">
            {formatPrice(earnings)}
          </span>
        </div>

        {breakdown && (
          <dl className="m-0 mt-3 space-y-1 text-ate-xs">
            <div className="flex justify-between">
              <dt className="text-ate-text-secondary">Envío</dt>
              <dd className="m-0 text-ate-text-primary">{formatPrice(breakdown.delivery_fee)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ate-text-secondary">Comisión</dt>
              <dd className="m-0 text-ate-text-primary">{formatPrice(breakdown.commission)}</dd>
            </div>
          </dl>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold"
        >
          Continuar
        </button>
      </div>
    </div>
  );
};

export default DeliveryEarningsModal;
