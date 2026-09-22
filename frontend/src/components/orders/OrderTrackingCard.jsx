import { Link } from "react-router-dom";
import { Check } from "lucide-react";

const STEPS = ["Realizado", "Aceptado", "En la tienda", "En camino", "En la puerta"];

const TRACKING = {
  pending: { done: 1, active: 1, note: "Esperando que un repartidor acepte tu pedido." },
  accepted: { done: 2, active: 2, note: "Tu pedido fue aceptado." },
  at_store: { done: 3, active: 3, note: "El repartidor llegó a la tienda." },
  on_the_way: { done: 3, active: 3, note: "El repartidor va camino a tu domicilio." },
  arrived: { done: 4, active: 4, note: "El repartidor llegó a tu domicilio." },
  delivered: { done: 5, active: -1, note: "¡Tu pedido fue entregado!" },
};

const OrderTrackingCard = ({ order, to, showCode = true }) => {
  const { done, active, note } = TRACKING[order.status] || { done: 0, active: -1, note: "" };
  const driver = [order.driver_first_name, order.driver_last_name].filter(Boolean).join(" ");

  const content = (
    <>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="block text-ate-sm font-bold text-ate-text-primary tracking-tight">
            {order.order_number}
          </span>
          <span className="block text-ate-2xs text-ate-text-hint truncate">
            {order.business_name}
          </span>
        </div>
        {showCode && order.delivery_code && (
          <div className="text-right shrink-0">
            <span className="block text-ate-3xs uppercase tracking-wide text-ate-text-hint">
              Código
            </span>
            <span className="block text-ate-xs font-bold text-ate-text-primary tracking-[0.2em]">
              {order.delivery_code}
            </span>
          </div>
        )}
      </header>

      <ol className="list-none p-0 m-0 mt-3 flex">
        {STEPS.map((label, index) => {
          const completed = index < done;
          const isActive = index === active;
          const lineFilled = index <= done || index === active;
          return (
            <li key={label} className="flex-1 flex flex-col items-center relative">
              {index > 0 && (
                <span
                  aria-hidden="true"
                  className={`absolute top-2.5 right-1/2 w-full h-0.5 ${lineFilled ? "bg-ate-black" : "bg-ate-border"}`}
                />
              )}
              <span
                aria-current={isActive ? "step" : undefined}
                className={`relative z-10 w-5 h-5 rounded-full grid place-items-center text-ate-3xs font-bold ${
                  completed
                    ? "bg-ate-black text-white"
                    : isActive
                      ? "border-2 border-ate-black bg-ate-bg-card text-ate-text-primary animate-breathe"
                      : "bg-ate-bg-badge text-ate-text-hint"
                }`}
              >
                {completed ? <Check size={11} /> : index + 1}
              </span>
              <span
                className={`mt-1 text-ate-3xs text-center leading-tight ${
                  isActive ? "font-semibold text-ate-text-primary" : "text-ate-text-hint"
                }`}
              >
                {label}
              </span>
            </li>
          );
        })}
      </ol>

      <p className="text-ate-2xs text-ate-text-secondary text-center mt-2.5 mb-0">{note}</p>
      {driver && (
        <p className="text-ate-3xs text-ate-text-hint text-center mt-0.5 mb-0">Repartidor: {driver}</p>
      )}
    </>
  );

  const className =
    "block rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 mb-3 no-underline";

  if (to) {
    return (
      <Link to={to} className={className}>
        {content}
      </Link>
    );
  }

  return <article className={className}>{content}</article>;
};

export default OrderTrackingCard;
