import { Link } from "react-router-dom";
import { Store, MapPin, AlertTriangle, Clock } from "lucide-react";
import { formatPrice } from "../../utils/units.js";
import { getDeliveryBreakdown } from "../../utils/pricing.js";
import OrderStatusBadge from "./OrderStatusBadge.jsx";
import OrderProgress from "./OrderProgress.jsx";

const formatDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const OrderCard = ({
  order,
  showBusiness = false,
  showAddress = false,
  showProgress = false,
  customerView = false,
  highlight = false,
  children,
}) => {
  const delivery = customerView
    ? getDeliveryBreakdown(order)
    : { isFree: false, effectiveFee: Number(order.delivery_fee) || 0, remainingDiscount: Number(order.discount_amount) || 0 };
  const address = [order.street, order.ext_num, order.int_num && `Int. ${order.int_num}`, order.colonia, order.city].filter(Boolean).join(", ");

  return (
    <article
      className={`rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 ${
        highlight ? "animate-breathe-border" : ""
      }`}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="block text-ate-sm font-bold text-ate-text-primary tracking-tight">
            {order.order_number}
          </span>
          <span className="inline-flex items-center gap-1 text-ate-2xs text-ate-text-hint">
            <Clock size={12} /> {formatDate(order.created_at)}
          </span>
        </div>
        <OrderStatusBadge status={order.status} />
      </header>

      {order.status === "unfulfilled" && (
        <div className="flex items-start gap-2 rounded-ate-lg bg-ate-red/10 border border-ate-red/30 p-3 mt-3">
          <AlertTriangle size={14} className="text-ate-red shrink-0 mt-0.5" />
          <p className="text-ate-xs text-ate-red m-0">
            El negocio no ha podido surtir tu mercancía.
            {order.unfulfilled_reason ? ` Motivo: ${order.unfulfilled_reason}` : ""}
          </p>
        </div>
      )}

      {showProgress && <OrderProgress order={order} className="mt-3" />}

      <div className="mt-3 space-y-1.5">
        {showBusiness && (
          <Link
            to={`/${order.business_slug}`}
            className="inline-flex items-center gap-1.5 text-ate-xs font-semibold text-ate-text-primary no-underline"
          >
            <Store size={14} /> {order.business_name}
          </Link>
        )}
        {showAddress && address && (
          <span className="flex items-start gap-1 text-ate-2xs text-ate-text-hint">
            <MapPin size={12} className="mt-0.5 shrink-0" /> {address}
          </span>
        )}
      </div>

      <ul className="list-none p-0 m-0 mt-3 space-y-1 border-t border-ate-border pt-3">
        {(order.items || []).map((item, index) => (
          <li key={`${item.product_id}-${index}`} className="flex justify-between gap-3 text-ate-xs">
            <span className="text-ate-text-primary min-w-0">
              {item.quantity} {item.unit_key === "pieces" ? "pz" : item.unit_key} · {item.name}
              {item.variant_label && (
                <span className="block text-ate-2xs text-ate-text-hint">{item.variant_label}</span>
              )}
              {item.note && <span className="block text-ate-2xs text-ate-text-hint">Nota: {item.note}</span>}
            </span>
            <span className="text-ate-text-secondary shrink-0">{formatPrice(item.subtotal)}</span>
          </li>
        ))}
      </ul>

      <dl className="m-0 mt-3 pt-3 border-t border-ate-border space-y-1 text-ate-xs">
        <div className="flex justify-between">
          <dt className="text-ate-text-secondary">Entrega</dt>
          <dd className="text-ate-text-primary m-0">
            {order.fulfillment_channel === "pickup"
              ? "Recoger en tienda"
              : "Domicilio del negocio"}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ate-text-secondary">Productos</dt>
          <dd className="text-ate-text-primary m-0">{formatPrice(order.subtotal)}</dd>
        </div>
        {order.fulfillment_channel !== "pickup" && (
          <div className="flex justify-between">
            <dt className="text-ate-text-secondary">
              {order.fulfillment_channel === "delivery" ? "Envío" : "Servicio"}{" "}
              {order.delivery_fee_estimated ? "estimado " : ""}({order.items_count} artículos)
            </dt>
            <dd className="text-ate-text-primary m-0">
              {delivery.isFree ? (
                <span className="text-ate-text-savings font-semibold">GRATIS</span>
              ) : (
                formatPrice(delivery.effectiveFee)
              )}
            </dd>
          </div>
        )}
        {delivery.remainingDiscount > 0 && (
          <div className="flex justify-between">
            <dt className="text-ate-text-savings">Cupón</dt>
            <dd className="text-ate-text-savings m-0">−{formatPrice(delivery.remainingDiscount)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="font-bold text-ate-text-primary">Total</dt>
          <dd className="font-bold text-ate-text-primary m-0">{formatPrice(order.total)}</dd>
        </div>
      </dl>

      {children && <div className="flex flex-wrap gap-2 mt-3">{children}</div>}
    </article>
  );
};

export default OrderCard;
