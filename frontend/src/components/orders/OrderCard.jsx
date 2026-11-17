import { Link } from "react-router-dom";
import { Store, MapPin, AlertTriangle, Clock, Phone, MessageCircle } from "lucide-react";
import { formatPrice } from "../../utils/units.js";
import { getDeliveryBreakdown, showsServiceLine } from "../../utils/pricing.js";
import OrderStatusBadge from "./OrderStatusBadge.jsx";
import OrderProgress from "./OrderProgress.jsx";
import DriverLevelBadge from "../driver/DriverLevelBadge.jsx";
import DriverRatingSummary from "../driver/DriverRatingSummary.jsx";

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
  showDriver = false,
  showAddress = false,
  showDeliveryCode = false,
  showProgress = false,
  customerView = false,
  highlight = false,
  children,
}) => {
  const delivery = customerView
    ? getDeliveryBreakdown(order)
    : { isFree: false, effectiveFee: Number(order.delivery_fee) || 0, remainingDiscount: Number(order.discount_amount) || 0 };
  const address = [order.street, order.ext_num, order.int_num && `Int. ${order.int_num}`, order.colonia, order.city].filter(Boolean).join(", ");
  const driver = [order.driver_first_name, order.driver_last_name].filter(Boolean).join(" ");
  const driverDigits = String(order.driver_phone || "").replace(/\D/g, "");
  const selfFulfilled = ["store", "pickup", "delivery"].includes(order.fulfillment_channel);
  const unassignedDelivery =
    !selfFulfilled &&
    order.status === "pending" &&
    !order.requested_driver_id &&
    !order.driver_id;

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

      {showDeliveryCode && !selfFulfilled && order.delivery_code && !["cancelled", "unfulfilled"].includes(order.status) && (
        <div className="rounded-ate-lg bg-ate-bg-badge border border-ate-border p-3 mt-3 text-center">
          <span className="block text-ate-2xs uppercase tracking-wide text-ate-text-hint">
            Código de entrega
          </span>
          <span className="block text-ate-lg font-bold text-ate-text-primary tracking-[0.3em]">
            {order.delivery_code}
          </span>
          <span className="block text-ate-2xs text-ate-text-hint mt-0.5">
            Dáselo al repartidor cuando recibas tu pedido.
          </span>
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
        {showDriver && driver && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex flex-wrap items-center gap-1.5 text-ate-2xs text-ate-text-hint">
              Repartidor: {driver}
              <DriverLevelBadge level={order.driver_level} />
              <DriverRatingSummary
                average={order.driver_rating_average}
                count={order.driver_rating_count}
              />
            </span>
            {driverDigits && (
              <>
                <a
                  href={`tel:${driverDigits}`}
                  className="inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-text-link no-underline"
                >
                  <Phone size={12} /> {order.driver_phone}
                </a>
                <a
                  href={`https://wa.me/52${driverDigits}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-green no-underline"
                >
                  <MessageCircle size={12} /> WhatsApp
                </a>
              </>
            )}
          </div>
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
              : order.fulfillment_channel === "delivery"
              ? "Domicilio del negocio"
              : order.fulfillment_channel === "store"
              ? "Tienda"
              : "Aytencargo"}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ate-text-secondary">Productos</dt>
          <dd className="text-ate-text-primary m-0">{formatPrice(order.subtotal)}</dd>
        </div>
        {showsServiceLine(order) && (
          <div className="flex justify-between">
            <dt className="text-ate-text-secondary">Comisión Aytencargo</dt>
            <dd className="text-ate-text-primary m-0">
              {formatPrice(order.platform_fee_amount ?? order.commission_amount)}
            </dd>
          </div>
        )}
        {order.fulfillment_channel !== "pickup" && (
          <div className="flex justify-between">
            <dt className="text-ate-text-secondary">
              {order.fulfillment_channel === "delivery" ? "Envío" : "Servicio"}{" "}
              {order.delivery_fee_estimated ? "estimado " : ""}({order.items_count} artículos)
            </dt>
            <dd className="text-ate-text-primary m-0">
              {unassignedDelivery && !order.delivery_fee_estimated ? (
                <span className="text-ate-text-hint font-semibold">Por asignar</span>
              ) : delivery.isFree ? (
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
