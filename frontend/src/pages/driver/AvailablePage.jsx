import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Store, Inbox, Check, Navigation, Star, Route, Wallet, Ban, Layers } from "lucide-react";
import { driverService } from "../../services/driverService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import { formatPrice } from "../../utils/units.js";
import EmptyState from "../../ui/EmptyState.jsx";

const formatDateTime = (value) => {
  if (!value) return "";
  return new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeStyle: "short" }).format(new Date(value));
};

const AvailablePage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [accepting, setAccepting] = useState(null);

  const { data: profile } = useQuery({
    queryKey: ["driver", "me"],
    queryFn: () => driverService.me(),
  });

  const { data: activeOrders } = useQuery({
    queryKey: ["driver", "active"],
    queryFn: () => driverService.active(),
    refetchInterval: 15000,
  });

  const { data: orders, isLoading } = useQuery({
    queryKey: ["driver", "available"],
    queryFn: () => driverService.available(),
    refetchInterval: 15000,
  });

  useOrderEvents({
    onEvent: (event, payload) => {
      if (event === "order_available" && payload?.order) {
        push(`Nuevo pedido ${payload.order.order_number} en tu zona`, "info", 5000);
      }
    },
  });

  const activeCount = activeOrders?.length || 0;
  const maxActive = profile?.max_active_orders ?? 3;
  const activeBusinessName = activeOrders?.[0]?.business_name ?? null;
  const atCapacity = activeCount >= maxActive;

  const accept = async (order) => {
    setAccepting(order.id);
    try {
      await driverService.accept(order.id);
      push(`Tomaste el pedido ${order.order_number}`, "success");
      await queryClient.invalidateQueries({ queryKey: ["driver"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      navigate(`/repartidor/activo?order=${order.id}`);
    } catch (err) {
      push(err.message, "error", 6000);
      queryClient.invalidateQueries({ queryKey: ["driver", "available"] });
    } finally {
      setAccepting(null);
    }
  };

  const hasBase = profile?.base_latitude != null && profile?.base_longitude != null;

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

      {profile?.blocked && (
        <div className="flex items-start gap-2 rounded-ate-lg bg-ate-red/10 border border-ate-red/30 p-3 mb-4">
          <Ban size={16} className="text-ate-red shrink-0 mt-0.5" />
          <p className="text-ate-xs text-ate-red m-0">
            Estás bloqueado para recibir pedidos${profile.blocked_until ? ` hasta el ${formatDateTime(profile.blocked_until)}` : ""}.
            Rechazaste un pedido en nivel 0.
          </p>
        </div>
      )}

      {!profile?.blocked && hasBase && (
        <p className="text-ate-xs text-ate-text-hint mt-0 mb-3">
          Nivel {profile?.reputation_level ?? 0} · {profile?.reputation_points ?? 0} puntos · ganas hasta{" "}
          {profile?.max_earnings === null || profile?.max_earnings === undefined
            ? "cualquier monto"
            : formatPrice(profile.max_earnings)}{" "}
          por entrega. Verás los datos del cliente al aceptar.
        </p>
      )}

      {activeCount > 0 && (
        <div className="flex items-start gap-2 rounded-ate-lg bg-ate-amber-bg border border-ate-border p-3 mb-4">
          <Layers size={16} className="text-ate-amber shrink-0 mt-0.5" />
          <p className="text-ate-xs text-ate-text-secondary m-0">
            {atCapacity
              ? `Llegaste al tope de ${maxActive} entregas activas. Termina alguna para tomar más.`
              : `Tienes ${activeCount} de ${maxActive} entregas activas${activeBusinessName ? ` en ${activeBusinessName}` : ""}. Puedes agregar más pedidos de ese negocio; los de otras tiendas se deshabilitan.`}
          </p>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <div key={i} className="h-36 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
          ))}
        </div>
      ) : orders?.length ? (
        <ul className="list-none p-0 m-0 space-y-3">
          {orders.map((order) => {
            const stars = order.client_reputation?.stars ?? 0;
            const sameBusiness = order.from_current_business === true;
            const blockedByBatch = activeCount > 0 && !sameBusiness;
            const disabled = accepting === order.id || atCapacity || blockedByBatch;
            return (
              <li key={order.id} className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-ate-sm font-bold text-ate-text-primary">{order.order_number}</span>
                  <div className="flex items-center gap-2">
                    {sameBusiness && (
                      <span className="rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold bg-ate-amber-bg text-ate-amber">
                        Mismo negocio
                      </span>
                    )}
                    <span className="inline-flex items-center gap-0.5" aria-label={`Reputación nivel ${stars}`}>
                      {Array.from({ length: Math.max(1, Math.min(stars, 5)) }).map((_, i) => (
                        <Star key={i} size={14} className="text-ate-amber fill-ate-amber" />
                      ))}
                    </span>
                  </div>
                </div>

                <span className="flex items-center gap-1.5 text-ate-xs font-semibold text-ate-text-primary mt-2">
                  <Store size={14} /> {order.business_name}
                </span>

                <div className="mt-2.5 grid grid-cols-2 gap-2 text-ate-2xs">
                  <span className="flex items-center gap-1 text-ate-text-secondary">
                    <Route size={12} /> {order.distance_to_store_km ?? "—"} km a la tienda
                  </span>
                  <span className="flex items-center gap-1 text-ate-text-secondary">
                    <Route size={12} /> {order.distance_to_customer_km ?? "—"} km al cliente
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 mt-2">
                  <span className="text-ate-2xs text-ate-text-hint">
                    Envío {formatPrice(order.earnings_breakdown?.delivery_fee ?? order.delivery_fee)}
                    {order.earnings_breakdown ? ` · Comisión ${formatPrice(order.earnings_breakdown.commission)}` : ""}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-ate-border">
                  <span className="inline-flex items-center gap-1 text-ate-xs font-bold text-ate-green">
                    <Wallet size={14} /> Ganancia {formatPrice(order.earnings ?? order.delivery_fee)}
                  </span>
                  <button
                    type="button"
                    onClick={() => accept(order)}
                    disabled={disabled}
                    className="ue-touch-target px-4 rounded-ate-lg bg-ate-ink text-white text-ate-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Check size={14} /> {accepting === order.id ? "Aceptando…" : "Aceptar"}
                  </button>
                </div>
                {blockedByBatch && (
                  <p className="text-ate-2xs text-ate-text-hint mt-2 mb-0">
                    Completa tu entrega actual para tomar pedidos de otra tienda.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          icon={Inbox}
          title={hasBase ? "No hay pedidos en tu zona por ahora." : "Configura tu zona para ver pedidos."}
          description="Los pedidos disponibles aparecerán aquí en tiempo real."
          action={
            !hasBase ? (
              <Link
                to="/repartidor/zona"
                className="inline-block rounded-ate-lg bg-ate-ink text-white text-ate-sm font-semibold px-4 ue-touch-target leading-[3rem] no-underline"
              >
                Configurar mi zona
              </Link>
            ) : undefined
          }
        />
      )}
    </div>
  );
};

export default AvailablePage;
