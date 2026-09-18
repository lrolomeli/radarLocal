import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, Wallet, PackageCheck, Undo2, Route } from "lucide-react";
import { driverService } from "../../services/driverService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import { formatPrice } from "../../utils/units.js";

const ActivePage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();

  const { data: orders, isLoading } = useQuery({
    queryKey: ["driver", "active"],
    queryFn: () => driverService.active(),
  });

  useOrderEvents();

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["driver"] });
    queryClient.invalidateQueries({ queryKey: ["orders"] });
  };

  const deliver = async (order) => {
    if (!window.confirm(`¿Confirmas que entregaste ${order.order_number}?`)) return;
    try {
      await driverService.deliver(order.id);
      push("Pedido entregado", "success");
      refresh();
    } catch (err) {
      push(err.message, "error");
    }
  };

  const release = async (order) => {
    if (!window.confirm(`¿Renunciar a ${order.order_number}? Volverá a estar disponible.`)) return;
    try {
      await driverService.release(order.id);
      push("Renunciaste al pedido", "info");
      refresh();
    } catch (err) {
      push(err.message, "error");
    }
  };

  if (isLoading) {
    return <div className="h-40 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />;
  }

  if (!orders?.length) {
    return (
      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-8 text-center">
        <Route size={26} className="mx-auto mb-2 text-ate-text-hint" />
        <p className="text-ate-sm text-ate-text-secondary m-0">No tienes una entrega activa.</p>
        <Link
          to="/repartidor/disponibles"
          className="inline-block mt-4 rounded-ate-lg bg-ate-black text-white text-ate-sm font-semibold px-4 ue-touch-target leading-[3rem] no-underline"
        >
          Ver pedidos disponibles
        </Link>
      </div>
    );
  }

  return (
    <div className="pb-8 space-y-4">
      {orders.map((order) => {
        const address = [order.street, order.ext_num, order.int_num && `Int. ${order.int_num}`, order.colonia, order.city, order.zip]
          .filter(Boolean)
          .join(", ");
        return (
          <article key={order.id} className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
            <div className="flex items-start justify-between gap-3">
              <span className="text-ate-sm font-bold text-ate-text-primary">{order.order_number}</span>
              <span className="rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold bg-ate-text-link/10 text-ate-text-link">
                En reparto
              </span>
            </div>

            <div className="mt-3">
              <span className="block text-ate-2xs uppercase tracking-wide text-ate-text-hint">
                Entregar en
              </span>
              <span className="flex items-start gap-1.5 text-ate-sm font-semibold text-ate-text-primary mt-0.5">
                <MapPin size={14} className="mt-0.5 shrink-0" /> {address || "Sin dirección"}
              </span>
              {order.notes && (
                <span className="block text-ate-2xs text-ate-text-hint mt-1">Notas: {order.notes}</span>
              )}
            </div>

            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${order.latitude},${order.longitude}`}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 text-ate-xs font-semibold text-ate-text-link no-underline"
            >
              <Route size={13} /> Abrir ruta en Google Maps
            </a>

            <div className="mt-3 pt-3 border-t border-ate-border">
              <span className="block text-ate-2xs uppercase tracking-wide text-ate-text-hint">
                Recoger en
              </span>
              <span className="text-ate-xs text-ate-text-primary">
                {order.business_name}
                {order.business_address?.street
                  ? ` · ${[order.business_address.street, order.business_address.ext_num].filter(Boolean).join(" ")}`
                  : ""}
              </span>
            </div>

            <ul className="list-none p-0 m-0 mt-3 space-y-1">
              {order.items.map((item, index) => (
                <li key={`${item.product_id}-${index}`} className="flex justify-between gap-3 text-ate-xs">
                  <span className="text-ate-text-primary">
                    {item.quantity} {item.unit_key === "pieces" ? "pz" : item.unit_key} · {item.name}
                    {item.note && (
                      <span className="block text-ate-2xs text-ate-text-hint">Nota: {item.note}</span>
                    )}
                  </span>
                  <span className="text-ate-text-secondary shrink-0">{formatPrice(item.subtotal)}</span>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-between mt-3 pt-3 border-t border-ate-border">
              <span className="text-ate-sm font-bold text-ate-text-primary">
                Cobrar {formatPrice(order.total)}
              </span>
              <span className="inline-flex items-center gap-1 text-ate-2xs text-ate-text-hint">
                <Wallet size={13} /> Efectivo
              </span>
            </div>

            <div className="flex gap-2 mt-4">
              <button
                type="button"
                onClick={() => release(order)}
                className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-secondary text-ate-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Undo2 size={14} /> Renunciar
              </button>
              <button
                type="button"
                onClick={() => deliver(order)}
                className="flex-1 ue-touch-target rounded-ate-lg bg-ate-green text-white text-ate-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <PackageCheck size={14} /> Entregado
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
};

export default ActivePage;
