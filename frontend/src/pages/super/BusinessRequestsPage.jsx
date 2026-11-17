import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clock, MessageCircle, Store, XCircle } from "lucide-react";
import { useToast } from "../../contexts/ToastContext.jsx";
import { businessRequestService } from "../../services/businessRequestService.js";
import EmptyState from "../../ui/EmptyState.jsx";
import ErrorState from "../../ui/ErrorState.jsx";
import { relativeDate } from "../../utils/market.js";

const FILTERS = [
  { value: "", label: "Todas" },
  { value: "new", label: "Nuevas" },
  { value: "contacted", label: "Contactadas" },
  { value: "scheduled", label: "Agendadas" },
  { value: "activated", label: "Activadas" },
  { value: "rejected", label: "Rechazadas" },
];

const STATUS_STYLES = {
  new: "bg-ate-amber-bg text-ate-amber",
  contacted: "bg-ate-text-link/10 text-ate-text-link",
  scheduled: "bg-ate-bg-badge text-ate-text-secondary",
  activated: "bg-ate-green/10 text-ate-green",
  rejected: "bg-ate-red/10 text-ate-red",
  cancelled: "bg-ate-bg-badge text-ate-text-hint",
};

const STATUS_LABELS = {
  new: "Nueva",
  contacted: "Contactada",
  scheduled: "Agendada",
  activated: "Activada",
  rejected: "Rechazada",
  cancelled: "Cancelada",
};

const whatsappLink = (phone, name) => {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 10) digits = `52${digits}`;
  const text = encodeURIComponent(
    `Hola, soy del equipo de Aytencargo. Recibimos la solicitud para registrar ${name}. ¿Podemos coordinar para verificarla?`
  );
  return `https://wa.me/${digits}?text=${text}`;
};

const BusinessRequestsPage = () => {
  const { push } = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");

  const requests = useQuery({
    queryKey: ["super", "business-requests", status, query],
    queryFn: () => businessRequestService.admin.list({ status, q: query }),
  });

  const update = useMutation({
    mutationFn: ({ id, payload }) => businessRequestService.admin.update(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["super", "business-requests"] });
      push("Solicitud actualizada", "success");
    },
    onError: (error) => push(error.message, "error"),
  });

  const setStatusFor = (request, nextStatus) => {
    if (nextStatus === "rejected") {
      const reason = window.prompt("Motivo del rechazo (opcional)");
      if (reason === null) return;
      update.mutate({
        id: request.id,
        payload: { status: "rejected", rejection_reason: reason },
      });
      return;
    }
    if (nextStatus === "activated") {
      const raw = window.prompt("ID del negocio para vincular (opcional)");
      if (raw === null) return;
      const businessId = Number(raw);
      update.mutate({
        id: request.id,
        payload: {
          status: "activated",
          ...(Number.isInteger(businessId) && businessId > 0
            ? { business_id: businessId }
            : {}),
        },
      });
      return;
    }
    update.mutate({ id: request.id, payload: { status: nextStatus } });
  };

  const rows = requests.data || [];

  return (
    <div className="pb-10">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="m-0 text-ate-lg font-bold text-ate-text-primary">Altas de negocios</h1>
          <p className="m-0 text-ate-xs text-ate-text-hint">
            Solicitudes enviadas desde la app. Contacta por WhatsApp y activa manualmente.
          </p>
        </div>
        <Link
          to="/super/negocios/nuevo"
          className="inline-flex items-center gap-1.5 rounded-ate-lg bg-ate-ink px-3 py-2 text-ate-2xs font-bold text-white no-underline"
        >
          <Store size={14} /> Crear negocio
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 mt-3">
        {FILTERS.map((filter) => (
          <button
            key={filter.value}
            type="button"
            onClick={() => setStatus(filter.value)}
            className={`rounded-ate-pill border px-3 py-1.5 text-ate-2xs font-semibold ${
              status === filter.value
                ? "bg-ate-ink text-white border-ate-black"
                : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
            }`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Buscar por negocio, teléfono o correo…"
        className="mt-3 w-full px-3 py-2 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-xs text-ate-text-primary outline-none focus:border-ate-border-strong"
      />

      {requests.isLoading ? (
        <div className="mt-3 h-28 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
      ) : requests.isError ? (
        <div className="mt-3">
          <ErrorState
            title="No pudimos cargar las solicitudes"
            description="Revisa tu conexión e intenta de nuevo."
            onRetry={requests.refetch}
          />
        </div>
      ) : !rows.length ? (
        <div className="mt-3">
          <EmptyState
            icon={Clock}
            title="Sin solicitudes"
            description="Cuando un negocio envíe su alta desde la app, aparecerá aquí."
          />
        </div>
      ) : (
        <ul className="list-none p-0 m-0 mt-3 space-y-3">
          {rows.map((request) => (
            <li
              key={request.id}
              className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="m-0 text-ate-sm font-bold text-ate-text-primary truncate">
                    {request.business_name}
                  </p>
                  <p className="m-0 text-ate-2xs text-ate-text-hint">
                    {request.category || "Sin categoría"} ·{" "}
                    {relativeDate(request.created_at)}
                  </p>
                  <p className="m-0 text-ate-2xs text-ate-text-hint">
                    {[request.neighborhood, request.address?.colonia, request.address?.city]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-ate-pill px-2 py-0.5 text-ate-3xs font-semibold ${
                    STATUS_STYLES[request.status] || "bg-ate-bg-badge text-ate-text-hint"
                  }`}
                >
                  {STATUS_LABELS[request.status] || request.status}
                </span>
              </div>

              <div className="mt-2 grid gap-1 text-ate-2xs text-ate-text-secondary sm:grid-cols-2">
                <span>
                  Contacto: <strong>{request.contact_phone}</strong>
                </span>
                <span>
                  Cuenta: {[request.first_name, request.last_name].filter(Boolean).join(" ")} ·{" "}
                  {request.user_phone || request.user_email || request.user_id}
                </span>
                <span>Origen: {request.source}</span>
                {request.notes && <span>Notas: {request.notes}</span>}
                {request.linked_business_name && (
                  <span>
                    Perfil vinculado: <strong>{request.linked_business_name}</strong>
                  </span>
                )}
                {request.rejection_reason && (
                  <span className="text-ate-red">Motivo: {request.rejection_reason}</span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 mt-3">
                <a
                  href={whatsappLink(request.contact_phone, request.business_name)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-ate-lg bg-ate-green px-3 py-2 text-ate-2xs font-bold text-white no-underline"
                >
                  <MessageCircle size={13} /> WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => setStatusFor(request, "contacted")}
                  disabled={update.isPending}
                  className="inline-flex items-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-page px-3 py-2 text-ate-2xs font-bold text-ate-text-primary disabled:opacity-50"
                >
                  <Check size={13} /> Contactado
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFor(request, "scheduled")}
                  disabled={update.isPending}
                  className="rounded-ate-lg border border-ate-border bg-ate-bg-page px-3 py-2 text-ate-2xs font-bold text-ate-text-primary disabled:opacity-50"
                >
                  Agendado
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFor(request, "activated")}
                  disabled={update.isPending}
                  className="rounded-ate-lg bg-ate-ink px-3 py-2 text-ate-2xs font-bold text-white disabled:opacity-50"
                >
                  Activado
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFor(request, "rejected")}
                  disabled={update.isPending}
                  className="inline-flex items-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-page px-3 py-2 text-ate-2xs font-bold text-ate-red disabled:opacity-50"
                >
                  <XCircle size={13} /> Rechazar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default BusinessRequestsPage;
