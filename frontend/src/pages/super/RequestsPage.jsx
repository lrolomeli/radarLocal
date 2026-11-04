import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { Inbox, Search, X } from "lucide-react";
import { orderRequestService } from "../../services/orderRequestService.js";
import { businessService } from "../../services/businessService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import { useChatUnread } from "../../hooks/useChatUnread.js";
import ChatThreadModal from "../../components/chat/ChatThreadModal.jsx";
import OrderRequestCard from "../../components/orders/OrderRequestCard.jsx";
import EmptyState from "../../ui/EmptyState.jsx";

const FILTERS = [
  { value: "", label: "Todas" },
  { value: "pending", label: "Pendientes" },
  { value: "attended", label: "Atendidas" },
  { value: "cancelled", label: "Canceladas" },
];

const PAGE_SIZE = 20;

const inputClass =
  "w-full h-10 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong";

const SuperRequestsPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [status, setStatus] = useState("");
  const [businessId, setBusinessId] = useState("");
  const [busy, setBusy] = useState(null);
  const [chatRequest, setChatRequest] = useState(null);
  const { orderRequests: requestUnread } = useChatUnread();

  const requestParam = searchParams.get("request");

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: businesses } = useQuery({
    queryKey: ["super", "businesses"],
    queryFn: () => businessService.list(),
  });

  const { data, isLoading, isFetchingNextPage, hasNextPage, fetchNextPage } = useInfiniteQuery({
    queryKey: ["order-requests", "super", status, debounced, businessId],
    queryFn: ({ pageParam }) =>
      orderRequestService.superList({
        status: status || undefined,
        business_id: businessId || undefined,
        q: debounced || undefined,
        limit: PAGE_SIZE,
        offset: pageParam,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.has_more ? lastPage.offset + lastPage.requests.length : undefined,
    refetchInterval: 20000,
  });

  const requests = useMemo(() => {
    const seen = new Set();
    return (data?.pages.flatMap((page) => page.requests) || []).filter((request) => {
      if (seen.has(request.id)) return false;
      seen.add(request.id);
      return true;
    });
  }, [data]);

  const total = data?.pages[0]?.total ?? 0;
  const remaining = Math.max(total - requests.length, 0);

  useEffect(() => {
    if (!requestParam || !requests.length) return;
    const element = document.getElementById(`request-${requestParam}`);
    if (element) element.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [requestParam, requests.length]);

  useOrderEvents();

  const update = async (request, nextStatus, internalNote) => {
    setBusy(request.id);
    try {
      await orderRequestService.superUpdateStatus(request.id, {
        status: nextStatus,
        ...(internalNote !== undefined ? { internal_note: internalNote } : {}),
      });
      push("Solicitud actualizada", "success");
      queryClient.invalidateQueries({ queryKey: ["order-requests"] });
      return true;
    } catch (err) {
      push(err.message, "error");
      return false;
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="pb-10 lg:pb-0">
      <p className="text-ate-xs text-ate-text-hint mt-0 mb-3">
        Solicitudes de pedido libre de todos los negocios. Se confirman por WhatsApp o por el chat
        y no pasan por reparto, comisión ni analítica de pedidos.
      </p>

      <div className="relative mb-3">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ate-text-hint" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar folio, cliente, teléfono, negocio o mensaje…"
          aria-label="Buscar solicitudes"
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
        {FILTERS.map((filter) => (
          <button
            key={filter.value || "all"}
            type="button"
            onClick={() => setStatus(filter.value)}
            className={`shrink-0 px-3 py-1.5 rounded-ate-pill text-ate-2xs font-semibold border ${
              status === filter.value
                ? "bg-ate-ink text-white border-ate-black"
                : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
            }`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2 mb-3 lg:grid-cols-[minmax(180px,240px)_minmax(0,1fr)] lg:items-end">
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
      </div>

      <div className="flex items-center justify-between mb-2">
        <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">Solicitudes</h2>
        {!isLoading && (
          <span className="text-ate-2xs text-ate-text-hint">
            {total} {total === 1 ? "resultado" : "resultados"}
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-40 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
            />
          ))}
        </div>
      ) : requests.length ? (
        <>
          <ul className="list-none p-0 m-0 space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
            {requests.map((request) => (
              <li
                key={request.id}
                id={`request-${request.id}`}
                className={
                  String(request.id) === requestParam
                    ? "rounded-ate-lg ring-2 ring-ate-border-strong"
                    : "rounded-ate-lg"
                }
              >
                <OrderRequestCard
                  request={request}
                  view="super"
                  busy={busy === request.id}
                  onStatus={(nextStatus) => update(request, nextStatus)}
                  onSaveNote={(note) => update(request, request.status, note)}
                  onChat={() => setChatRequest(request)}
                  chatUnread={requestUnread[request.id] || 0}
                />
              </li>
            ))}
          </ul>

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
          title="No hay solicitudes."
          description="Las solicitudes de pedido libre aparecerán aquí en cuanto se envíen."
        />
      )}

      <ChatThreadModal
        open={Boolean(chatRequest)}
        reference={
          chatRequest ? { type: "order_request", referenceId: chatRequest.id } : null
        }
        onClose={() => setChatRequest(null)}
      />
    </div>
  );
};

export default SuperRequestsPage;
