import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { ChevronRight, Inbox, Search, X } from "lucide-react";
import { orderService } from "../../services/orderService.js";
import { businessService } from "../../services/businessService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import EmptyState from "../../ui/EmptyState.jsx";
import { formatPrice } from "../../utils/units.js";
import OrderStatusBadge from "../../components/orders/OrderStatusBadge.jsx";

const FILTERS = [
  { value: "active", label: "Activas", active: true },
  { value: "pending", label: "Pendientes", status: "pending" },
  {
    value: "in_progress",
    label: "En reparto",
    status: "accepted,at_store,on_the_way,arrived",
  },
  { value: "delivered", label: "Entregados", status: "delivered" },
  { value: "unfulfilled", label: "No surtidos", status: "unfulfilled" },
  { value: "cancelled", label: "Cancelados", status: "cancelled" },
  { value: "all", label: "Todas" },
];

const PAGE_SIZE = 20;

const formatDate = (value) => {
  if (!value) return "";
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
};

const fullName = (first, last) => [first, last].filter(Boolean).join(" ");

const inputClass =
  "w-full h-10 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong";

const SuperOrdersPage = () => {
  const { push } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [filter, setFilter] = useState(FILTERS[0]);
  const [businessId, setBusinessId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const orderParam = searchParams.get("order");

  useEffect(() => {
    if (orderParam) navigate(`/super/ordenes/${orderParam}`, { replace: true });
  }, [orderParam, navigate]);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: businesses } = useQuery({
    queryKey: ["super", "businesses"],
    queryFn: () => businessService.list(),
  });

  const { data, isLoading, isFetchingNextPage, hasNextPage, fetchNextPage } = useInfiniteQuery({
    queryKey: ["orders", "super", filter.value, debounced, businessId, from, to],
    queryFn: ({ pageParam }) =>
      orderService.superList({
        active: filter.active,
        status: filter.status,
        q: debounced || undefined,
        business_id: businessId || undefined,
        from: from || undefined,
        to: to || undefined,
        limit: PAGE_SIZE,
        offset: pageParam,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.has_more ? lastPage.offset + lastPage.orders.length : undefined,
    refetchInterval: 15000,
  });

  const orders = useMemo(() => {
    const seen = new Set();
    return (data?.pages.flatMap((page) => page.orders) || []).filter((order) => {
      if (seen.has(order.id)) return false;
      seen.add(order.id);
      return true;
    });
  }, [data]);
  const total = data?.pages[0]?.total ?? 0;
  const remaining = Math.max(total - orders.length, 0);

  useOrderEvents({
    onEvent: (event, payload) => {
      const number = payload?.order?.order_number;
      if (event === "order_created" && number) push(`Nuevo pedido ${number}`, "info", 4000);
    },
  });

  return (
    <div className="pb-10 lg:pb-0">
      <p className="text-ate-xs text-ate-text-hint mt-0 mb-3">
        Vista global sin filtro de zona. Toca un pedido para ver el detalle completo.
      </p>

      <div className="relative mb-3">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ate-text-hint" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar #pedido, cliente, teléfono, negocio…"
          aria-label="Buscar pedidos"
          className="w-full h-11 pl-9 pr-9 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint outline-none focus:border-ate-border-strong"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            aria-label="Limpiar búsqueda"
            className="absolute right-2 top-1/2 -translate-y-1/2 grid place-items-center w-7 h-7 rounded-full bg-ate-bg-badge text-ate-text-secondary"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-3 -mb-1">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setFilter(item)}
            className={`shrink-0 px-3 py-1.5 rounded-ate-pill text-ate-2xs font-semibold border ${
              filter.value === item.value
                ? "bg-ate-ink text-white border-ate-black"
                : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 mb-3 lg:grid-cols-[minmax(180px,240px)_minmax(0,1fr)] lg:items-end">
        <label className="block">
          <span className="block text-ate-3xs font-semibold uppercase tracking-wide text-ate-text-hint mb-1">
            Negocio
          </span>
          <select
            value={businessId}
            onChange={(event) => setBusinessId(event.target.value)}
            className={inputClass}
          >
            <option value="">Todos</option>
            {(businesses || []).map((business) => (
              <option key={business.id} value={business.id}>
                {business.name}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="block text-ate-3xs font-semibold uppercase tracking-wide text-ate-text-hint mb-1">
              Desde
            </span>
            <input
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="block text-ate-3xs font-semibold uppercase tracking-wide text-ate-text-hint mb-1">
              Hasta
            </span>
            <input
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              className={inputClass}
            />
          </label>
        </div>
      </div>

      <div className="flex items-center justify-between mb-2">
        <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">Pedidos</h2>
        {!isLoading && (
          <span className="text-ate-2xs text-ate-text-hint">
            {total} {total === 1 ? "resultado" : "resultados"}
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-16 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
            />
          ))}
        </div>
      ) : orders.length ? (
        <>
          <div className="rounded-ate-lg border border-ate-border bg-ate-bg-card overflow-hidden">
            <div className="grid grid-cols-[minmax(0,1.05fr)_minmax(0,1.35fr)_auto_auto] gap-2 px-3 py-2 bg-ate-bg-badge border-b border-ate-border text-ate-3xs font-semibold uppercase tracking-wide text-ate-text-hint">
              <span>Pedido</span>
              <span>Negocio · cliente</span>
              <span className="text-right">Total</span>
              <span className="text-right">Fecha</span>
            </div>
            <ul className="list-none p-0 m-0 divide-y divide-ate-border">
              {orders.map((order) => (
                <li key={order.id} id={`order-${order.id}`}>
                  <Link
                    to={`/super/ordenes/${order.id}`}
                    aria-label={`Pedido ${order.order_number}, ${fullName(
                      order.client_first_name,
                      order.client_last_name
                    )}, ${formatPrice(order.total)}`}
                    className="grid grid-cols-[minmax(0,1.05fr)_minmax(0,1.35fr)_auto_auto] gap-2 items-center px-3 py-2.5 min-h-[56px] no-underline active:bg-ate-bg-badge/60"
                  >
                    <span className="min-w-0">
                      <span className="block text-ate-xs font-bold text-ate-text-primary truncate">
                        {order.order_number}
                      </span>
                      <OrderStatusBadge status={order.status} className="mt-0.5 inline-block" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-ate-2xs font-semibold text-ate-text-primary truncate">
                        {order.business_name || "—"}
                      </span>
                      <span className="block text-ate-2xs text-ate-text-secondary truncate">
                        {fullName(order.client_first_name, order.client_last_name) || "Sin nombre"}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block text-ate-xs font-bold text-ate-text-primary whitespace-nowrap">
                        {formatPrice(order.total)}
                      </span>
                      <span className="block text-ate-3xs text-ate-text-hint whitespace-nowrap">
                        {order.items_count} art.
                      </span>
                    </span>
                    <span className="flex items-center justify-end gap-1 text-ate-3xs text-ate-text-hint whitespace-nowrap">
                      {formatDate(order.created_at)}
                      <ChevronRight size={14} className="text-ate-text-hint shrink-0" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {hasNextPage && (
            <button
              type="button"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
              className="w-full ue-touch-target mt-3 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-xs font-semibold text-ate-text-primary disabled:opacity-50"
            >
              {isFetchingNextPage ? "Cargando…" : `Cargar más (${remaining})`}
            </button>
          )}
        </>
      ) : (
        <EmptyState
          icon={Inbox}
          title={
            filter.value === "all" && !debounced
              ? "Todavía no hay pedidos."
              : "Sin pedidos que coincidan."
          }
          description={
            filter.value === "all" && !debounced
              ? "Los pedidos aparecerán aquí en cuanto se creen."
              : "Ajusta la búsqueda o los filtros."
          }
        />
      )}
    </div>
  );
};

export default SuperOrdersPage;
