import { CheckCircle2, Wallet } from "lucide-react";
import { formatPrice } from "../../utils/units.js";
import Dialog from "../../ui/Dialog.jsx";

const DeliveryEarningsModal = ({ order, onClose }) => {
  if (!order) return null;
  const earnings = order.earnings ?? order.delivery_fee ?? 0;
  const breakdown = order.earnings_breakdown;

  return (
    <Dialog
      open
      onClose={onClose}
      label="Ganancia de la entrega"
      zIndex={700}
      panelClassName="max-w-[360px] p-6 text-center"
    >
        <span className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-full bg-ate-green/10">
          <CheckCircle2 size={28} className="text-ate-green" />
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
              <dt className="text-ate-text-secondary">Envío base</dt>
              <dd className="m-0 text-ate-text-primary">
                {formatPrice(breakdown.distance_fee ?? breakdown.delivery_fee)}
              </dd>
            </div>
            {Number(breakdown.risk_fee) > 0 && (
              <div className="flex justify-between">
                <dt className="text-ate-text-secondary">Riesgo</dt>
                <dd className="m-0 text-ate-text-primary">{formatPrice(breakdown.risk_fee)}</dd>
              </div>
            )}
            {Number(breakdown.commission) > 0 && (
              <div className="flex justify-between">
                <dt className="text-ate-text-secondary">Comisión</dt>
                <dd className="m-0 text-ate-text-primary">{formatPrice(breakdown.commission)}</dd>
              </div>
            )}
          </dl>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold"
        >
          Continuar
        </button>
    </Dialog>
  );
};

export default DeliveryEarningsModal;
