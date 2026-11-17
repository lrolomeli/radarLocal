import { useNavigate } from "react-router-dom";
import { CheckCircle2, Store, Truck } from "lucide-react";
import { formatPrice } from "../../utils/units.js";
import { getDeliveryBreakdown, showsServiceLine } from "../../utils/pricing.js";
import Sheet from "../../ui/Sheet.jsx";

const OrderConfirmationModal = ({ order }) => {
  const navigate = useNavigate();
  if (!order) return null;

  const delivery = getDeliveryBreakdown(order);
  const pickup = order.fulfillment_channel === "pickup";
  const selfFulfilled = ["store", "pickup", "delivery"].includes(order.fulfillment_channel);
  const unassigned = !selfFulfilled && !order.requested_driver_id && !order.driver_id;

  return (
    <Sheet
      open
      label="Pedido confirmado"
      zIndex={700}
      closeOnEscape={false}
      panelClassName="p-6 pb-8 flex flex-col items-center text-center"
    >
        <span className="grid place-items-center w-16 h-16 rounded-full bg-ate-green/10 mb-3">
          <CheckCircle2 size={28} className="text-ate-green" />
        </span>
        <h2 className="text-ate-lg font-bold text-ate-text-primary m-0">¡Listo!</h2>
        <p className="text-ate-sm text-ate-text-secondary mt-1.5 mb-4">
          Revisa <button type="button" onClick={() => navigate("/mis-ordenes", { replace: true })} className="text-ate-text-link font-semibold bg-transparent border-none cursor-pointer p-0">Tus pedidos</button> para ver el estado
          {pickup
            ? ". Recoge tu pedido en la tienda y paga al recoger."
            : order.fulfillment_channel === "store"
            ? ". La tienda gestiona la entrega."
            : order.fulfillment_channel === "delivery"
            ? ". El negocio se encarga de preparar y entregar tu pedido."
            : unassigned
            ? ". Tu pedido se ha registrado y estamos buscando un repartidor para que pueda atenderlo. El envío mostrado es estimado y puede ajustarse cuando acepte."
            : order.requested_driver_id
            ? ". El repartidor debe aceptar tu pedido; te avisaremos del total final."
            : " y el código de entrega para el repartidor."}
        </p>

        <div className="w-full rounded-ate-lg bg-ate-bg-badge border border-ate-border p-4 mb-5">
          <span className="block text-ate-2xs uppercase tracking-wide text-ate-text-hint">
            Número de pedido
          </span>
          <span className="block text-ate-xl font-bold text-ate-text-primary tracking-tight">
            {order.order_number}
          </span>
          {order.delivery_code && !selfFulfilled && (
            <>
              <span className="block text-ate-2xs uppercase tracking-wide text-ate-text-hint mt-3">
                Código de entrega
              </span>
              <span className="block text-ate-lg font-bold text-ate-text-primary tracking-[0.3em]">
                {order.delivery_code}
              </span>
            </>
          )}
          <div className="flex items-center justify-center gap-3 mt-2 text-ate-2xs text-ate-text-secondary">
            <span className="inline-flex items-center gap-1">
              <Store size={12} /> {order.business?.name}
            </span>
            <span className="inline-flex items-center gap-1">
              <Truck size={12} /> {formatPrice(order.total)}
            </span>
          </div>
        </div>

        <dl className="w-full m-0 mb-5 space-y-1.5 text-ate-xs">
          <div className="flex justify-between">
            <dt className="text-ate-text-secondary">Artículos</dt>
            <dd className="text-ate-text-primary m-0">{order.items_count}</dd>
          </div>
          {showsServiceLine(order) && (
            <div className="flex justify-between">
              <dt className="text-ate-text-secondary">Comisión Aytencargo</dt>
              <dd className="text-ate-text-primary m-0">
                {formatPrice(order.platform_fee_amount ?? order.commission_amount)}
              </dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-ate-text-secondary">Entrega</dt>
            <dd className="text-ate-text-primary m-0">
              {pickup
                ? "Recoger en tienda"
                : order.fulfillment_channel === "delivery"
                ? "Domicilio del negocio"
                : order.fulfillment_channel === "store"
                ? "Tienda"
                : "Aytencargo"}
            </dd>
          </div>
          {!pickup && (
            <div className="flex justify-between">
              <dt className="text-ate-text-secondary">
                {order.fulfillment_channel === "delivery" ? "Envío" : "Servicio"}
              </dt>
              <dd className="text-ate-text-primary m-0 text-right">
                {unassigned && !order.delivery_fee_estimated ? (
                  <span className="text-ate-text-hint font-semibold">Por asignar</span>
                ) : delivery.isFree ? (
                  <span className="text-ate-text-savings font-semibold">GRATIS</span>
                ) : (
                  formatPrice(delivery.effectiveFee)
                )}
                {order.delivery_fee_estimated && (
                  <span className="block text-ate-2xs text-ate-text-hint">estimado</span>
                )}
              </dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-ate-text-secondary">Pago</dt>
            <dd className="text-ate-text-primary m-0">Efectivo al recibir</dd>
          </div>
        </dl>

        <div className="w-full flex gap-2">
          <button
            type="button"
            onClick={() => navigate("/mis-ordenes", { replace: true })}
            className="flex-1 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold"
          >
            Ver mis pedidos
          </button>
          <button
            type="button"
            onClick={() => navigate("/", { replace: true })}
            className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold"
          >
            Seguir comprando
          </button>
        </div>
    </Sheet>
  );
};

export default OrderConfirmationModal;
