import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Route,
  Store,
  Truck,
} from "lucide-react";
import { formatPrice } from "../../utils/units.js";
import { formatAddress } from "../../utils/addressFields.js";
import { ACTIVE_ORDER_STATUSES } from "../../utils/orders.js";
import { showsServiceLine } from "../../utils/pricing.js";
import OrderStatusBadge from "./OrderStatusBadge.jsx";
import OrderProgress from "./OrderProgress.jsx";
import DriverLevelBadge from "../driver/DriverLevelBadge.jsx";
import DriverRatingSummary from "../driver/DriverRatingSummary.jsx";

const formatDate = (value) => {
  if (!value) return "";
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
};

const fullName = (first, last) => [first, last].filter(Boolean).join(" ");

const mapsUrl = (latitude, longitude) =>
  latitude != null && longitude != null
    ? `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`
    : null;

const MapButton = ({ latitude, longitude, label = "Mapa" }) => {
  const url = mapsUrl(latitude, longitude);
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex ue-touch-target items-center justify-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-card px-3 text-ate-xs font-bold text-ate-text-primary no-underline"
    >
      <Route size={14} /> {label}
    </a>
  );
};

const ContactLink = ({ href, icon: Icon, children, className = "" }) => (
  <a
    href={href}
    target={href.startsWith("http") ? "_blank" : undefined}
    rel={href.startsWith("http") ? "noreferrer" : undefined}
    className={`inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-text-link no-underline ${className}`}
  >
    <Icon size={12} /> {children}
  </a>
);

const SuperOrderCard = ({ order, children }) => {
  const customerName = fullName(order.client_first_name, order.client_last_name);
  const driverName = fullName(order.driver_first_name, order.driver_last_name);
  const customerDigits = String(order.client_phone || "").replace(/\D/g, "");
  const driverDigits = String(order.driver_phone || "").replace(/\D/g, "");
  const customerAddress = formatAddress(order);
  const businessAddress = order.business_address
    ? formatAddress(order.business_address)
    : "";
  const isActive = ACTIVE_ORDER_STATUSES.includes(order.status);

  return (
    <article className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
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
            Pedido no surtido.
            {order.unfulfilled_reason ? ` Motivo: ${order.unfulfilled_reason}` : ""}
          </p>
        </div>
      )}

      {isActive && <OrderProgress order={order} className="mt-3" />}

      <div className="grid gap-2 mt-3">
        <section className="rounded-ate-md bg-ate-bg-badge border border-ate-border p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="block text-ate-3xs font-bold uppercase tracking-wide text-ate-text-hint">
                Cliente
              </span>
              <span className="block text-ate-sm font-semibold text-ate-text-primary">
                {customerName || "Sin nombre"}
              </span>
              <span className="block text-ate-2xs text-ate-text-secondary">
                Reputación: {Number(order.client_reputation_points) || 0} puntos
              </span>
              {customerAddress && (
                <span className="flex items-start gap-1 text-ate-2xs text-ate-text-secondary mt-1">
                  <MapPin size={12} className="mt-0.5 shrink-0" /> {customerAddress}
                </span>
              )}
              <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1.5">
                {order.client_phone && (
                  <ContactLink href={`tel:${customerDigits}`} icon={Phone}>
                    {order.client_phone}
                  </ContactLink>
                )}
                {customerDigits && (
                  <ContactLink href={`https://wa.me/52${customerDigits}`} icon={MessageCircle}>
                    WhatsApp
                  </ContactLink>
                )}
                {order.client_email && (
                  <ContactLink href={`mailto:${order.client_email}`} icon={Mail}>
                    {order.client_email}
                  </ContactLink>
                )}
              </div>
            </div>
            <MapButton latitude={order.latitude} longitude={order.longitude} />
          </div>
        </section>

        <section className="rounded-ate-md bg-ate-bg-badge border border-ate-border p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="block text-ate-3xs font-bold uppercase tracking-wide text-ate-text-hint">
                Repartidor
              </span>
              {order.driver_id ? (
                <>
                  <span className="block text-ate-sm font-semibold text-ate-text-primary">
                    {driverName || "Sin nombre"}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5 text-ate-2xs text-ate-text-secondary">
                    <span>Nivel {order.driver_level ?? 0}</span>
                    <DriverLevelBadge level={order.driver_level} />
                    <DriverRatingSummary
                      average={order.driver_rating_average}
                      count={order.driver_rating_count}
                    />
                  </span>
                  <span className="block text-ate-2xs text-ate-text-secondary">
                    {order.driver_active === false ? "Inactivo" : "Activo"}
                    {order.driver_available ? " · Disponible" : ""}
                  </span>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1.5">
                    {order.driver_phone && (
                      <ContactLink href={`tel:${driverDigits}`} icon={Phone}>
                        {order.driver_phone}
                      </ContactLink>
                    )}
                    {driverDigits && (
                      <ContactLink href={`https://wa.me/52${driverDigits}`} icon={MessageCircle}>
                        WhatsApp
                      </ContactLink>
                    )}
                    {order.driver_email && (
                      <ContactLink href={`mailto:${order.driver_email}`} icon={Mail}>
                        {order.driver_email}
                      </ContactLink>
                    )}
                  </div>
                </>
              ) : (
                <span className="flex items-center gap-1.5 text-ate-sm text-ate-text-secondary">
                  <Truck size={14} /> Sin repartidor asignado
                </span>
              )}
            </div>
          </div>
        </section>

        <section className="rounded-ate-md bg-ate-bg-badge border border-ate-border p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="block text-ate-3xs font-bold uppercase tracking-wide text-ate-text-hint">
                Comercio
              </span>
              <Link
                to={`/${order.business_slug}`}
                className="inline-flex items-center gap-1.5 text-ate-sm font-semibold text-ate-text-primary no-underline"
              >
                <Store size={14} /> {order.business_name}
              </Link>
              {businessAddress && (
                <span className="flex items-start gap-1 text-ate-2xs text-ate-text-secondary mt-1">
                  <MapPin size={12} className="mt-0.5 shrink-0" /> {businessAddress}
                </span>
              )}
            </div>
            <MapButton
              latitude={order.business_address?.latitude}
              longitude={order.business_address?.longitude}
            />
          </div>
        </section>
      </div>

      <ul className="list-none p-0 m-0 mt-3 space-y-2 border-t border-ate-border pt-3">
        {(order.items || []).map((item, index) => (
          <li key={`${item.product_id}-${index}`} className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2">
              {item.image && (
                <img
                  src={item.image}
                  alt=""
                  loading="lazy"
                  className="h-9 w-9 shrink-0 rounded-ate-sm object-cover"
                 decoding="async" />
              )}
              <span className="text-ate-xs text-ate-text-primary min-w-0">
                <strong>{item.quantity}</strong> × {item.name}
                {item.variant_label && (
                  <span className="block text-ate-2xs text-ate-text-hint">{item.variant_label}</span>
                )}
                {item.note && (
                  <span className="block text-ate-2xs text-ate-text-hint">Nota: {item.note}</span>
                )}
              </span>
            </div>
            <span className="text-ate-text-secondary shrink-0 text-ate-xs">
              {formatPrice(item.subtotal)}
            </span>
          </li>
        ))}
      </ul>

      <dl className="m-0 mt-3 pt-3 border-t border-ate-border space-y-1 text-ate-xs">
        <div className="flex justify-between">
          <dt className="text-ate-text-secondary">Productos</dt>
          <dd className="text-ate-text-primary m-0">{formatPrice(order.subtotal)}</dd>
        </div>
        {showsServiceLine(order) && (
          <div className="flex justify-between">
            <dt className="text-ate-text-secondary">Servicio</dt>
            <dd className="text-ate-text-primary m-0">{formatPrice(order.commission_amount)}</dd>
          </div>
        )}
        {order.fulfillment_channel !== "pickup" && (
          <div className="flex justify-between">
            <dt className="text-ate-text-secondary">Envío ({order.items_count} artículos)</dt>
            <dd className="text-ate-text-primary m-0">{formatPrice(order.delivery_fee)}</dd>
          </div>
        )}
        {Number(order.risk_fee_amount) > 0 && (
          <div className="flex justify-between text-ate-2xs text-ate-text-hint">
            <dt>Incluye riesgo ({order.risk_fee_rate}%)</dt>
            <dd className="m-0">{formatPrice(order.risk_fee_amount)}</dd>
          </div>
        )}
        {Number(order.discount_amount) > 0 && (
          <div className="flex justify-between">
            <dt className="text-ate-text-savings">Descuento</dt>
            <dd className="text-ate-text-savings m-0">−{formatPrice(order.discount_amount)}</dd>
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

export default SuperOrderCard;
