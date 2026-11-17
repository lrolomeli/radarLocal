import { Check } from "lucide-react";

const DELIVERY_STEPS = ["Realizado", "Aceptado", "En la tienda", "En camino", "En la puerta"];
const BUSINESS_DELIVERY_STEPS = ["Realizado", "Aceptado", "En camino", "Entregado"];
const PICKUP_STEPS = ["Realizado", "Aceptado", "Listo para recoger", "Entregado"];

const TRACKING = {
  pending: { done: 1, note: "Esperando que un repartidor acepte tu pedido." },
  accepted: { done: 2, note: "Tu pedido fue aceptado." },
  at_store: { done: 3, note: "El repartidor llegó a la tienda." },
  on_the_way: { done: 4, note: "El repartidor va camino a tu domicilio." },
  arrived: { done: 5, note: "El repartidor llegó a tu domicilio." },
  delivered: { done: 5, note: "¡Tu pedido fue entregado!" },
};

const STORE_TRACKING = {
  pending: { done: 1, note: "Esperando que la tienda acepte tu pedido." },
  accepted: { done: 2, note: "La tienda aceptó tu pedido y lo está preparando." },
  on_the_way: { done: 4, note: "La tienda va camino a tu domicilio." },
  delivered: { done: 5, note: "¡Tu pedido fue entregado por la tienda!" },
};

const PICKUP_TRACKING = {
  pending: { done: 1, note: "Esperando que la tienda acepte tu pedido." },
  accepted: { done: 2, note: "La tienda aceptó tu pedido y lo está preparando." },
  ready: { done: 3, note: "Tu pedido está listo para recoger." },
  delivered: { done: 4, note: "¡Recogiste tu pedido!" },
};

const BUSINESS_DELIVERY_TRACKING = {
  pending: { done: 1, note: "Esperando que el negocio acepte tu pedido." },
  accepted: { done: 2, note: "El negocio aceptó tu pedido y lo está preparando." },
  out_for_delivery: { done: 3, note: "El negocio va camino a tu domicilio." },
  delivered: { done: 4, note: "¡Tu pedido fue entregado por el negocio!" },
};

const OrderProgress = ({ order, className = "" }) => {
  const pickup = order.fulfillment_channel === "pickup";
  const store = order.fulfillment_channel === "store";
  const delivery = order.fulfillment_channel === "delivery";
  const steps = pickup
    ? PICKUP_STEPS
    : delivery
      ? BUSINESS_DELIVERY_STEPS
      : DELIVERY_STEPS;
  const tracking = pickup
    ? PICKUP_TRACKING[order.status]
    : store
    ? STORE_TRACKING[order.status]
    : delivery
    ? BUSINESS_DELIVERY_TRACKING[order.status]
    : TRACKING[order.status];
  if (!tracking) return null;
  const { done } = tracking;
  let note = tracking.note;
  if (!pickup && !store && !delivery && order.status === "pending") {
    note = order.requested_driver_id
      ? "Esperando que el repartidor acepte tu pedido."
      : "Estamos buscando un repartidor para tu pedido.";
  }

  return (
    <div className={className}>
      <ol className="list-none p-0 m-0 flex">
        {steps.map((label, index) => {
          const completed = index < done;
          return (
            <li key={label} className="flex-1 flex flex-col items-center relative">
              {index > 0 && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute top-2.5 right-1/2 w-full h-0.5 bg-ate-border"
                  />
                  {index < done && (
                    <span
                      aria-hidden="true"
                      className="absolute top-2.5 right-1/2 w-full h-0.5 bg-ate-black"
                    />
                  )}
                  {index === done && (
                    <span
                      aria-hidden="true"
                      className="absolute top-2.5 right-full w-1/2 h-0.5 bg-ate-black"
                    />
                  )}
                </>
              )}
              <span
                className={`relative z-10 w-5 h-5 rounded-full grid place-items-center text-ate-3xs font-bold ${
                  completed ? "bg-ate-ink text-white" : "bg-ate-bg-badge text-ate-text-hint"
                }`}
              >
                {completed ? <Check size={12} /> : index + 1}
              </span>
              <span className="mt-1 text-ate-3xs text-center leading-tight text-ate-text-hint">
                {label}
              </span>
            </li>
          );
        })}
      </ol>

      <p className="text-ate-2xs text-ate-text-secondary text-center mt-2.5 mb-0">{note}</p>
    </div>
  );
};

export default OrderProgress;
