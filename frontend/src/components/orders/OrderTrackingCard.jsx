import { Link } from "react-router-dom";
import OrderProgress from "./OrderProgress.jsx";

const OrderTrackingCard = ({ order, to }) => {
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
        {order.delivery_code && (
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

      <OrderProgress order={order} className="mt-3" />
    </>
  );

  const className = `block rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 mb-3 no-underline ${
    order.status !== "delivered" ? "animate-breathe-border" : ""
  }`;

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
