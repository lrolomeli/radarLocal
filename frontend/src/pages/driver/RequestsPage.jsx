import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, X, Navigation, Route, Wallet, Ban, Layers, Clock } from "lucide-react";
import { driverService } from "../../services/driverService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import { formatPrice } from "../../utils/units.js";
import EmptyState from "../../ui/EmptyState.jsx";
import Toggle from "../../ui/Toggle.jsx";

const formatDateTime = (value) => {
  if (!value) return "";
  return new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeStyle: "short" }).format(
    new Date(value)
  );
};

const remainingMs = (value) => {
  if (!value) return 0;
  return Math.max(0, new Date(value).getTime() - Date.now());
};

const formatRemaining = (value) => {
  const ms = remainingMs(value);
  if (!value) return "";
  if (ms <= 0) return "Expirada";
  const total = Math.ceil(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
};

const RequestsPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [accepting, setAccepting] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [toggling, setToggling] = useState(false);
  const [, setTick] = useState(0);

  const { data: profile } = useQuery({
    queryKey: ["driver", "me"],
    queryFn: () => driverService.me(),
  });

  const { data: activeOrders } = useQuery({
    queryKey: ["driver", "active"],
    queryFn: () => driverService.active(),
    refetchInterval: 15000,
  });

  const { data: requests, isLoading } = useQuery({
    queryKey: ["driver", "requests"],
    queryFn: () => driverService.requests(),
    refetchInterval: 15000,
  });

  useOrderEvents();

  useEffect(() => {
    const timer = setInterval(() => setTick((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const activeCount = activeOrders?.length || 0;
  const maxActive = profile?.max_active_orders ?? 3;
  const activeBusinessName = activeOrders?.[0]?.business_name ?? null;
  const atCapacity = activeCount >= maxActive;
  const hasBase = profile?.base_latitude != null && profile?.base_longitude != null;
  const available = Boolean(profile?.is_available);
  const blocked = Boolean(profile?.blocked);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["driver"] });
    queryClient.invalidateQueries({ queryKey: ["orders"] });
  };

  const toggleAvailability = async (value) => {
    setToggling(true);
    try {
      await driverService.setAvailability({ is_available: value });
      queryClient.invalidateQueries({ queryKey: ["driver"] });
    } catch (err) {
      push(err.message, "error");
    } finally {
      setToggling(false);
    }
  };

  const accept = async (order) => {
    setAccepting(order.id);
    try {
      await driverService.accept(order.id);
      push(`Tomaste el pedido ${order.order_number}`, "success");
      refresh();
      navigate(`/repartidor/activo?order=${order.id}`);
    } catch (err) {
      push(err.message, "error", 6000);
      queryClient.invalidateQueries({ queryKey: ["driver", "requests"] });
    } finally {
      setAccepting(null);
    }
  };

  const reject = async (order) => {
    setRejecting(order.id);
    try {
      await driverService.reject(order.id);
      push(`Rechazaste el pedido ${order.order_number}`, "info");
      refresh();
    } catch (err) {
      push(err.message, "error", 6000);
      queryClient.invalidateQueries({ queryKey: ["driver", "requests"] });
    } finally {
      setRejecting(null);
    }
  };

  return (
    <div className="pb-8">
      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="flex items-center gap-1.5 text-ate-sm font-bold text-ate-text-primary">
              <Bell size={16} /> Recibir solicitudes
            </span>
            <span className="block text-ate-2xs text-ate-text-hint mt-0.5">
              Enciende para que los clientes te encuentren.
            </span>
          </div>
          <Toggle
            active={available}
            onToggle={toggleAvailability}
            label="Recibir solicitudes"
            disabled={blocked || toggling}
          />
        </div>
      </section>

      {!hasBase && (
        <div className="flex items-start gap-2 rounded-ate-lg bg-ate-amber-bg border border-ate-border p-3 mb-4">
          <Navigation size={16} className="text-ate-amber shrink-0 mt-0.5" />
          <p className="text-ate-xs text-ate-text-secondary m-0">
            Configura tu zona en{" "}
            <Link to="/repartidor/zona" className="text-ate-text-link font-semibold">
              Mi zona
            </Link>{" "}
            para empezar a recibir solicitudes.
          </p>
        </div>
      )}

      {blocked && (
        <div className="flex items-start gap-2 rounded-ate-lg bg-ate-red/10 border border-ate-red/30 p-3 mb-4">
          <Ban size={16} className="text-ate-red shrink-0 mt-0.5" />
          <p className="text-ate-xs text-ate-red m-0">
            Estás bloqueado para recibir solicitudes
            {profile.blocked_until ? ` hasta el ${formatDateTime(profile.blocked_until)}` : ""}.
          </p>
        </div>
      )}

      {hasBase && !available && !blocked && (
        <p className="text-ate-2xs text-ate-text-hint mt-0 mb-3">
          Estás apagado. Enciende el botón para recibir solicitudes.
        </p>
      )}

      {atCapacity && (
        <div className="flex items-start gap-2 rounded-ate-lg bg-ate-amber-bg border border-ate-border p-3 mb-4">
          <Layers size={16} className="text-ate-amber shrink-0 mt-0.5" />
          <p className="text-ate-xs text-ate-text-secondary m-0">
            Tienes {activeCount} de {maxActive} entregas activas
            {activeBusinessName ? ` en ${activeBusinessName}` : ""}. Termina alguna para aceptar
            más solicitudes.
          </p>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-40 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
            />
          ))}
        </div>
      ) : requests?.length ? (
        <ul className="list-none p-0 m-0 space-y-3">
          {requests.map((order) => {
            const remaining = remainingMs(order.offer_expires_at);
            const expired = order.offer_expires_at ? remaining <= 0 : false;
            const sameBusiness = order.from_current_business === true;
            const blockedByBatch = activeCount > 0 && !sameBusiness;
            const disabled =
              accepting === order.id ||
              rejecting === order.id ||
              atCapacity ||
              blocked ||
              blockedByBatch ||
              expired;
            return (
              <li key={order.id} className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-ate-sm font-bold text-ate-text-primary">
                    {order.order_number}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-ate-pill px-2 py-0.5 text-ate-2xs font-bold ${
                      expired
                        ? "bg-ate-red/10 text-ate-red"
                        : "bg-ate-amber-bg text-ate-amber"
                    }`}
                  >
                    <Clock size={12} /> {formatRemaining(order.offer_expires_at) || "—"}
                  </span>
                </div>

                <span className="mt-2 inline-flex rounded-ate-pill bg-ate-green/10 px-2 py-0.5 text-ate-2xs font-semibold text-ate-green">
                  El cliente te eligió
                </span>

                <span className="mt-2 block text-ate-xs font-semibold text-ate-text-primary">
                  {order.business_name}
                </span>

                <div className="mt-2.5 grid grid-cols-2 gap-2 text-ate-2xs">
                  <span className="flex items-center gap-1 text-ate-text-secondary">
                    <Route size={12} /> {order.distance_to_store_km ?? "—"} km al negocio
                  </span>
                  <span className="flex items-center gap-1 text-ate-text-secondary">
                    <Route size={12} /> {order.distance_to_customer_km ?? "—"} km al cliente
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 text-ate-2xs">
                  <span className="text-ate-text-hint">
                    Ruta total {order.route_distance_km ?? "—"} km
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-ate-green">
                    <Wallet size={14} /> {formatPrice(order.earnings ?? order.delivery_fee)}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between gap-3 border-t border-ate-border pt-3">
                  <span className="text-ate-2xs text-ate-text-hint">
                    Cobrar {formatPrice(order.total)}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => reject(order)}
                      disabled={disabled}
                      className="ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card px-3 text-ate-xs font-semibold text-ate-text-secondary inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <X size={14} /> {rejecting === order.id ? "Declinando…" : "Declinar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => accept(order)}
                      disabled={disabled}
                      className="ue-touch-target rounded-ate-lg bg-ate-ink px-4 text-ate-xs font-bold text-white inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Check size={14} /> {accepting === order.id ? "Aceptando…" : "Aceptar"}
                    </button>
                  </div>
                </div>

                {blockedByBatch && (
                  <p className="text-ate-2xs text-ate-text-hint mt-2 mb-0">
                    Completa tu entrega actual para aceptar solicitudes de otra tienda.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          icon={Bell}
          title={available ? "No tienes solicitudes por ahora." : "Estás apagado."}
          description={
            available
              ? "Cuando un cliente te elija, la solicitud aparecerá aquí."
              : "Enciende tu disponibilidad para recibir solicitudes."
          }
          action={
            !hasBase ? (
              <Link
                to="/repartidor/zona"
                className="inline-block rounded-ate-lg bg-ate-ink px-4 text-ate-sm font-semibold leading-[3rem] text-white no-underline ue-touch-target"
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

export default RequestsPage;
