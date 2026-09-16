import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Store, MapPin, Inbox, Check, Navigation } from "lucide-react";
import { driverService } from "../../services/driverService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import { formatPrice } from "../../utils/units.js";

const AvailablePage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [accepting, setAccepting] = useState(null);

  const { data: profile } = useQuery({
    queryKey: ["driver", "me"],
    queryFn: () => driverService.me(),
  });

  const { data: orders, isLoading } = useQuery({
    queryKey: ["driver", "available"],
    queryFn: () => driverService.available(),
  });

  useOrderEvents({
    onEvent: (event, payload) => {
      if (event === "order_available" && payload?.order) {
        push(`Nuevo pedido ${payload.order.order_number} en tu zona`, "info", 5000);
      }
    },
  });

  const accept = async (order) => {
    setAccepting(order.id);
    try {
      await driverService.accept(order.id);
      push(`Tomaste el pedido ${order.order_number}`, "success");
      queryClient.invalidateQueries({ queryKey: ["driver"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    } catch (err) {
      push(err.message, "error", 6000);
      queryClient.invalidateQueries({ queryKey: ["driver", "available"] });
    } finally {
      setAccepting(null);
    }
  };

  const hasBase = profile?.base_latitude != null && profile?.base_longitude != null;
  const radius = profile?.radius_km ?? 0.5;

  return (
    <div className="pb-8">
      {!hasBase && (
        <div className="flex items-start gap-2 rounded-ate-lg bg-ate-amber-bg border border-ate-border p-3 mb-4">
          <Navigation size={16} className="text-ate-amber shrink-0 mt-0.5" />
          <p className="text-ate-xs text-ate-text-secondary m-0">
            Configura tu zona en{" "}
            <Link to="/repartidor/zona" className="text-ate-text-link font-semibold">
              Mi zona
            </Link>{" "}
            para empezar a recibir pedidos.
          </p>
        </div>
      )}

      {hasBase && !profile?.is_available && (
        <p className="text-ate-2xs text-ate-text-hint mt-0 mb-3">
          Estás marcado como no disponible; activa el switch para recibir pedidos.
        </p>
      )}

      <p className="text-ate-xs text-ate-text-hint mt-0 mb-3">
        Pedidos a menos de {radius} km de tu zona. Verás la dirección exacta al aceptar.
      </p>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <div key={i} className="h-36 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
          ))}
        </div>
      ) : orders?.length ? (
        <ul className="list-none p-0 m-0 space-y-3">
          {orders.map((order) => (
            <li key={order.id} className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
              <div className="flex items-start justify-between gap-3">
                <span className="text-ate-sm font-bold text-ate-text-primary">{order.order_number}</span>
                <span className="rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold bg-ate-amber-bg text-ate-amber">
                  {order.delivery_distance_km} km
                </span>
              </div>

              <span className="flex items-center gap-1.5 text-ate-xs font-semibold text-ate-text-primary mt-2">
                <Store size={13} /> {order.business_name}
              </span>
              {order.business_address?.street && (
                <span className="flex items-start gap-1 text-ate-2xs text-ate-text-hint mt-0.5">
                  <MapPin size={11} className="mt-0.5 shrink-0" />
                  {[order.business_address.street, order.business_address.ext_num, order.business_address.colonia]
                    .filter(Boolean)
                    .join(", ")}
                  <span className="text-ate-text-hint">(recoger aquí)</span>
                </span>
              )}

              <ul className="list-none p-0 m-0 mt-2.5 space-y-1">
                {order.items.map((item, index) => (
                  <li key={`${item.product_id}-${index}`} className="text-ate-xs text-ate-text-secondary">
                    {item.quantity} × {item.name}
                  </li>
                ))}
              </ul>

              <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-ate-border">
                <span className="text-ate-2xs text-ate-text-hint">
                  {order.items_count} artículos · cobrar {formatPrice(order.total)}
                </span>
                <button
                  type="button"
                  onClick={() => accept(order)}
                  disabled={accepting === order.id}
                  className="ue-touch-target px-4 rounded-ate-lg bg-ate-black text-white text-ate-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Check size={14} /> {accepting === order.id ? "Aceptando…" : "Aceptar"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-8 text-center">
          <Inbox size={26} className="mx-auto mb-2 text-ate-text-hint" />
          <p className="text-ate-sm text-ate-text-secondary m-0">
            {hasBase ? "No hay pedidos en tu zona por ahora." : "Configura tu zona para ver pedidos."}
          </p>
        </div>
      )}
    </div>
  );
};

export default AvailablePage;
