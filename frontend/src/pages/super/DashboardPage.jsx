import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Inbox,
  Users,
  Store,
  Truck,
  Plus,
  Settings,
  Ticket,
  Ruler,
  MapPin,
  Lock,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";
import { superDashboardService } from "../../services/superDashboardService.js";
import { securityService } from "../../services/securityService.js";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import OrderStatusBadge from "../../components/orders/OrderStatusBadge.jsx";
import { formatPrice } from "../../utils/units.js";

const formatDate = (value) => {
  if (!value) return "";
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
};

const nameOf = (item) =>
  [item.first_name, item.last_name].filter(Boolean).join(" ") || item.email || item.phone || "Usuario";

const KpiCard = ({ icon: Icon, label, value, hint, tone = "default" }) => (
  <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3.5">
    <div className="flex items-center gap-2">
      <span
        className={`grid place-items-center w-8 h-8 rounded-full ${
          tone === "amber" ? "bg-ate-amber-bg text-ate-amber" : "bg-ate-bg-badge text-ate-text-secondary"
        }`}
      >
        <Icon size={16} />
      </span>
      <span className="text-ate-2xs font-semibold text-ate-text-secondary">{label}</span>
    </div>
    <p className="text-ate-2xl font-bold text-ate-text-primary m-0 mt-2">{value}</p>
    {hint && <p className="text-ate-2xs text-ate-text-hint m-0 mt-0.5">{hint}</p>}
  </div>
);

const Panel = ({ title, action, children, className = "" }) => (
  <section className={`rounded-ate-lg bg-ate-bg-card border border-ate-border ${className}`}>
    <div className="flex items-center gap-2 px-4 pt-3.5 pb-2 border-b border-ate-border">
      <h2 className="flex-1 text-ate-sm font-bold text-ate-text-primary m-0">{title}</h2>
      {action}
    </div>
    <div className="p-3">{children}</div>
  </section>
);

const EmptyRow = ({ children }) => (
  <p className="text-ate-xs text-ate-text-hint m-0 py-4 text-center">{children}</p>
);

const QUICK_ACTIONS = [
  { to: "/super/ordenes", label: "Órdenes", icon: Inbox },
  { to: "/super/usuarios", label: "Usuarios", icon: Users },
  { to: "/super/negocios", label: "Negocios", icon: Store },
  { to: "/super/oficinas", label: "Oficinas", icon: MapPin },
  { to: "/super/cupones", label: "Cupones", icon: Ticket },
  { to: "/super/unidades", label: "Unidades", icon: Ruler },
  { to: "/super/ajustes", label: "Ajustes", icon: Settings },
];

const DashboardPage = () => {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["super", "dashboard"],
    queryFn: () => superDashboardService.get(),
    refetchInterval: 30000,
  });
  const { data: security } = useQuery({
    queryKey: ["security", "status"],
    queryFn: () => securityService.status(),
  });

  useOrderEvents({
    onEvent: (event) => {
      if (["order_created", "order_updated", "business_request", "driver_request"].includes(event)) {
        queryClient.invalidateQueries({ queryKey: ["super", "dashboard"] });
      }
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
          ))}
        </div>
        <div className="h-64 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
      </div>
    );
  }

  const counts = data?.counts || {};
  const hasFactor = Boolean(security?.totp?.enabled || security?.email?.enabled);

  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <KpiCard
          icon={Inbox}
          label="Pedidos activos"
          value={counts.active_orders ?? 0}
          hint={`${counts.pending_orders ?? 0} pendientes de aceptar`}
          tone="amber"
        />
        <KpiCard
          icon={Store}
          label="Por publicar"
          value={counts.pending_businesses ?? 0}
          hint={`${counts.active_businesses ?? 0} negocios activos`}
        />
        <KpiCard
          icon={Truck}
          label="Solicitudes repartidor"
          value={counts.driver_requests ?? 0}
          hint="Esperando revisión"
        />
        <KpiCard
          icon={Users}
          label="Usuarios"
          value={counts.total_users ?? 0}
          hint={`${counts.active_coupons ?? 0} cupones activos`}
        />
      </section>

      <div className="grid gap-4 xl:grid-cols-12">
        <Panel
          title="Pedidos activos"
          className="xl:col-span-6"
          action={
            <Link to="/super/ordenes" className="text-ate-2xs font-semibold text-ate-text-link no-underline inline-flex items-center gap-1">
              Ver todos <ArrowRight size={12} />
            </Link>
          }
        >
          {data?.active_orders?.length ? (
            <ul className="list-none p-0 m-0 divide-y divide-ate-border">
              {data.active_orders.map((order) => (
                <li key={order.id}>
                  <Link
                    to={`/super/ordenes/${order.id}`}
                    className="flex items-center gap-2 py-2.5 no-underline"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-ate-xs font-bold text-ate-text-primary truncate">
                        {order.order_number}
                      </span>
                      <span className="block text-ate-2xs text-ate-text-hint truncate">
                        {order.business_name || "—"} · {nameOf({ first_name: order.client_first_name, last_name: order.client_last_name })}
                      </span>
                    </span>
                    <OrderStatusBadge status={order.status} />
                    <span className="text-ate-xs font-semibold text-ate-text-primary whitespace-nowrap">
                      {formatPrice(order.total)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyRow>No hay pedidos activos.</EmptyRow>
          )}
        </Panel>

        <Panel
          title="Negocios por publicar"
          className="xl:col-span-3"
          action={
            <Link to="/super/negocios?view=pending" className="text-ate-2xs font-semibold text-ate-text-link no-underline">
              Ver
            </Link>
          }
        >
          {data?.pending_businesses?.length ? (
            <ul className="list-none p-0 m-0 space-y-2">
              {data.pending_businesses.map((business) => (
                <li key={business.id} className="min-w-0">
                  <Link to="/super/negocios?view=pending" className="block no-underline">
                    <span className="block text-ate-xs font-semibold text-ate-text-primary truncate">
                      {business.name}
                    </span>
                    <span className="block text-ate-2xs text-ate-text-hint truncate">
                      {business.creator_first_name || business.creator_email || "Solicitante"} ·{" "}
                      {formatDate(business.publication_requested_at)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyRow>Sin solicitudes.</EmptyRow>
          )}
        </Panel>

        <Panel
          title="Solicitudes de repartidor"
          className="xl:col-span-3"
          action={
            <Link to="/super/usuarios?view=requests" className="text-ate-2xs font-semibold text-ate-text-link no-underline">
              Ver
            </Link>
          }
        >
          {data?.driver_requests?.length ? (
            <ul className="list-none p-0 m-0 space-y-2">
              {data.driver_requests.map((user) => (
                <li key={user.uid}>
                  <Link to={`/super/usuarios?view=requests&q=${encodeURIComponent(user.phone || "")}`} className="block no-underline">
                    <span className="block text-ate-xs font-semibold text-ate-text-primary truncate">
                      {nameOf(user)}
                    </span>
                    <span className="block text-ate-2xs text-ate-text-hint truncate">
                      {user.phone} · {formatDate(user.driver_requested_at)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyRow>Sin solicitudes.</EmptyRow>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <Panel
          title="Usuarios recientes"
          className="xl:col-span-5"
          action={
            <Link to="/super/usuarios" className="text-ate-2xs font-semibold text-ate-text-link no-underline">
              Ver todos
            </Link>
          }
        >
          {data?.recent_users?.length ? (
            <ul className="list-none p-0 m-0 divide-y divide-ate-border">
              {data.recent_users.map((user) => (
                <li key={user.uid} className="flex items-center gap-2 py-2">
                  <span className="grid place-items-center w-7 h-7 shrink-0 rounded-full bg-ate-bg-badge text-ate-2xs font-bold text-ate-text-secondary">
                    {(user.first_name || "?").charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-ate-xs font-semibold text-ate-text-primary truncate">
                      {nameOf(user)}
                    </span>
                    <span className="block text-ate-2xs text-ate-text-hint truncate">
                      {user.phone} · {formatDate(user.created_at)}
                    </span>
                  </span>
                  {user.is_super_admin && (
                    <span className="text-ate-3xs font-bold text-ate-amber">Super</span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyRow>Sin usuarios.</EmptyRow>
          )}
        </Panel>

        <Panel title="Accesos rápidos" className="xl:col-span-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {QUICK_ACTIONS.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className="flex items-center gap-2 rounded-ate-lg border border-ate-border bg-ate-bg-card px-3 py-2.5 text-ate-xs font-semibold text-ate-text-secondary no-underline hover:bg-ate-bg-badge"
              >
                <Icon size={15} /> {label}
              </Link>
            ))}
            <Link
              to="/super/negocios/nuevo"
              className="flex items-center gap-2 rounded-ate-lg bg-ate-ink px-3 py-2.5 text-ate-xs font-semibold text-white no-underline"
            >
              <Plus size={15} /> Nuevo negocio
            </Link>
          </div>
        </Panel>

        <Panel title="Seguridad" className="xl:col-span-3">
          <div className="flex flex-col items-start gap-2">
            <span
              className={`grid place-items-center w-9 h-9 rounded-full ${
                hasFactor ? "bg-ate-green/10" : "bg-ate-amber-bg"
              }`}
            >
              {hasFactor ? (
                <ShieldCheck size={18} className="text-ate-green" />
              ) : (
                <ShieldAlert size={18} className="text-ate-amber" />
              )}
            </span>
            <p className="text-ate-xs font-semibold text-ate-text-primary m-0">
              {hasFactor ? "Segundo factor activo" : "Sin segundo factor"}
            </p>
            <p className="text-ate-2xs text-ate-text-hint m-0">
              {hasFactor ? "Tu login pide código." : "Actívalo para proteger tu cuenta."}
            </p>
            <Link
              to="/super/seguridad"
              className="inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-text-link no-underline"
            >
              Configurar <Lock size={12} />
            </Link>
          </div>
        </Panel>
      </div>
    </div>
  );
};

export default DashboardPage;
