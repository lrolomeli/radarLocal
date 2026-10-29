import { MapPin, MessageCircle, Phone, Route, Store, Wallet } from "lucide-react";
import { formatPrice } from "../../utils/units.js";
import { formatAddress } from "../../utils/addressFields.js";

const STATUS_LABELS = {
  accepted: "Por recoger",
  at_store: "En la tienda",
  on_the_way: "En camino",
  arrived: "En la puerta",
};

const mapsUrl = (latitude, longitude) =>
  latitude != null && longitude != null
    ? `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`
    : null;

const MapButton = ({ latitude, longitude }) => {
  const url = mapsUrl(latitude, longitude);
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex ue-touch-target min-w-24 items-center justify-center gap-1.5 rounded-ate-lg bg-ate-ink px-4 text-ate-sm font-bold text-white no-underline"
    >
      <Route size={16} /> Mapa
    </a>
  );
};

export const DriverBusinessCard = ({ businessName, address, children }) => {
  const latitude = address?.latitude;
  const longitude = address?.longitude;
  return (
    <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="flex items-center gap-1.5 text-ate-sm font-bold text-ate-text-primary">
            <Store size={14} /> Comercio
          </span>
          <span className="mt-0.5 block text-ate-sm font-semibold text-ate-text-primary">
            {businessName}
          </span>
          {address && formatAddress(address) && (
            <span className="mt-1 flex items-start gap-1 text-ate-2xs text-ate-text-secondary">
              <MapPin size={12} className="mt-0.5 shrink-0" /> {formatAddress(address)}
            </span>
          )}
        </div>
        <MapButton latitude={latitude} longitude={longitude} />
      </div>
      {children}
    </div>
  );
};

const DriverOrderCard = ({ order, children }) => {
  const customerName = [order.client_first_name, order.client_last_name]
    .filter(Boolean)
    .join(" ");
  const customerAddress = formatAddress(order);
  const customerDigits = String(order.client_phone || "").replace(/\D/g, "");
  const earnings = order.earnings ?? order.delivery_fee ?? 0;
  const breakdown = order.earnings_breakdown;

  return (
    <article id={`order-${order.id}`} className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
      <div className="flex items-start justify-between gap-3">
        <span className="text-ate-sm font-bold text-ate-text-primary">{order.order_number}</span>
        <span className="rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold bg-ate-text-link/10 text-ate-text-link">
          {STATUS_LABELS[order.status] || "En reparto"}
        </span>
      </div>

      <section className="mt-3 rounded-ate-md bg-ate-bg-badge border border-ate-border p-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="flex items-center gap-1.5 text-ate-sm font-bold text-ate-text-primary">
              <MapPin size={14} /> Domicilio
            </span>
            {customerName && (
              <span className="mt-0.5 block text-ate-sm font-semibold text-ate-text-primary">
                {customerName}
              </span>
            )}
            <span className="mt-1 block text-ate-xs text-ate-text-secondary">
              {customerAddress || "Sin dirección"}
            </span>
            {order.notes && (
              <span className="mt-1 block text-ate-2xs text-ate-text-hint">
                Notas: {order.notes}
              </span>
            )}
            {customerDigits && (
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <a
                  href={`tel:${customerDigits}`}
                  className="inline-flex items-center gap-1.5 text-ate-xs font-semibold text-ate-text-link no-underline"
                >
                  <Phone size={14} /> {order.client_phone}
                </a>
                <a
                  href={`https://wa.me/52${customerDigits}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-ate-xs font-semibold text-ate-green no-underline"
                >
                  <MessageCircle size={14} /> WhatsApp
                </a>
              </div>
            )}
          </div>
          <MapButton latitude={order.latitude} longitude={order.longitude} />
        </div>
      </section>

      <section className="mt-3 rounded-ate-md border border-ate-border p-3">
        <span className="block text-ate-3xs font-bold uppercase tracking-wide text-ate-text-hint">
          Productos
        </span>
        <ul className="list-none p-0 m-0 mt-2 space-y-2">
          {(order.items || []).map((item, index) => (
            <li
              key={`${item.product_id}-${index}`}
              className="flex items-start justify-between gap-3"
            >
              <div className="flex min-w-0 items-start gap-2">
                {item.image && (
                  <img
                    src={item.image}
                    alt=""
                    loading="lazy"
                    className="h-10 w-10 shrink-0 rounded-ate-sm object-cover"
                   decoding="async" />
                )}
                <span className="text-ate-xs text-ate-text-primary min-w-0">
                  <span className="block text-ate-sm font-semibold text-ate-text-primary">
                    {item.name}
                  </span>
                  <span className="block text-ate-2xs text-ate-text-hint">
                    {item.quantity} {item.unit_key === "pieces" ? "pz" : item.unit_key}
                  </span>
                  {item.variant_label && (
                    <span className="block text-ate-2xs text-ate-text-hint">
                      {item.variant_label}
                    </span>
                  )}
                  {item.note && (
                    <span className="block text-ate-2xs text-ate-text-hint">
                      Nota: {item.note}
                    </span>
                  )}
                </span>
              </div>
              <span className="shrink-0 text-ate-xs text-ate-text-secondary">
                {formatPrice(item.subtotal)}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-center justify-between border-t border-ate-border pt-2">
          <span className="text-ate-xs text-ate-text-secondary">Subtotal en tienda</span>
          <span className="text-ate-sm font-bold text-ate-text-primary">
            {formatPrice(order.subtotal)}
          </span>
        </div>
      </section>

      <div className="mt-3 rounded-ate-md bg-ate-bg-badge border border-ate-border p-3">
        <span className="block text-ate-3xs font-bold uppercase tracking-wide text-ate-text-hint">
          Cobrar al cliente
        </span>
        <span className="mt-0.5 block text-ate-2xl font-bold leading-tight text-ate-text-primary">
          {formatPrice(order.total)}
        </span>
      </div>

      <div className="mt-2 flex items-center justify-between rounded-ate-md bg-ate-green/10 border border-ate-green/30 p-3">
        <span className="inline-flex items-center gap-1.5 text-ate-xs font-semibold text-ate-green">
          <Wallet size={14} /> Ganancia por entregar
        </span>
        <span className="text-ate-base font-bold text-ate-green">{formatPrice(earnings)}</span>
      </div>

      {breakdown && (
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-ate-2xs text-ate-text-hint">
          <span>Envío base {formatPrice(breakdown.distance_fee ?? breakdown.delivery_fee)}</span>
          {Number(breakdown.risk_fee) > 0 && (
            <span>Riesgo {formatPrice(breakdown.risk_fee)}</span>
          )}
          {Number(breakdown.commission) > 0 && (
            <span>Comisión {formatPrice(breakdown.commission)}</span>
          )}
        </div>
      )}

      {children && <div className="mt-4 space-y-2">{children}</div>}
    </article>
  );
};

export default DriverOrderCard;
