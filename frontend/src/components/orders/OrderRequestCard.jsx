import { useState } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  MessageCircle,
  RotateCcw,
  StickyNote,
  Store,
  XCircle,
} from "lucide-react";
import ChatButton from "../chat/ChatButton.jsx";

const STATUS = {
  pending: {
    label: "Pendiente",
    className: "bg-ate-amber-bg text-ate-amber border-ate-amber/40",
  },
  attended: {
    label: "Atendida",
    className: "bg-ate-green/10 text-ate-green border-ate-green/30",
  },
  cancelled: {
    label: "Cancelada",
    className: "bg-ate-bg-badge text-ate-text-secondary border-ate-border",
  },
};

const secondaryButton =
  "inline-flex items-center justify-center gap-1.5 rounded-ate-pill border border-ate-border bg-ate-bg-card px-3 py-2 text-ate-2xs font-semibold ue-touch-target disabled:opacity-50";

const formatDate = (value) => {
  if (!value) return "";
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
};

const whatsappLink = (request) => {
  const digits = String(request.client?.phone || "").replace(/\D/g, "");
  if (!digits) return null;
  const full = digits.startsWith("52") ? digits : `52${digits}`;
  const name = request.client?.first_name ? ` ${request.client.first_name}` : "";
  const text = encodeURIComponent(
    `Hola${name}, soy de ${request.business?.name || "Aytencargo"}. Recibimos tu solicitud ${
      request.request_number
    }: ${String(request.message || "").slice(0, 200)}`
  );
  return `https://wa.me/${full}?text=${text}`;
};

export const OrderRequestStatusBadge = ({ status, className = "" }) => {
  const config = STATUS[status] || STATUS.pending;
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-ate-pill border px-2 py-0.5 text-ate-2xs font-semibold ${config.className} ${className}`}
    >
      {config.label}
    </span>
  );
};

const OrderRequestCard = ({
  request,
  view = "business",
  onStatus,
  onSaveNote,
  onChat,
  chatUnread = 0,
  busy = false,
}) => {
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState(request.internal_note || "");

  const staff = view !== "customer";
  const clientName =
    [request.client?.first_name, request.client?.last_name].filter(Boolean).join(" ") ||
    "Cliente";
  const phone = request.client?.phone || "";
  const wa = staff ? whatsappLink(request) : null;

  const saveNote = async () => {
    const ok = await onSaveNote(note);
    if (ok !== false) setNoteOpen(false);
  };

  return (
    <article className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-ate-2xs text-ate-text-hint m-0">{request.request_number}</p>
          <p className="text-ate-sm font-bold text-ate-text-primary m-0 truncate">
            {staff ? request.business?.name || "Negocio" : clientName}
          </p>
        </div>
        <OrderRequestStatusBadge status={request.status} />
      </div>

      {staff && (
        <p className="text-ate-2xs text-ate-text-secondary mt-1 mb-0">
          {clientName}
          {phone ? ` · ${phone}` : ""}
        </p>
      )}

      <p className="text-ate-sm text-ate-text-primary mt-2 mb-0 whitespace-pre-line break-words">
        {request.message}
      </p>

      {staff && request.internal_note && !noteOpen && (
        <p className="mt-2 mb-0 inline-flex items-start gap-1.5 rounded-ate-md bg-ate-bg-badge p-2 text-ate-2xs text-ate-text-secondary">
          <StickyNote size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
          {request.internal_note}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
        <span className="text-ate-2xs text-ate-text-hint">{formatDate(request.created_at)}</span>
        <div className="flex flex-wrap gap-2">
          {onChat && <ChatButton onClick={onChat} count={chatUnread} />}
          {!staff && request.business?.slug && (
            <Link to={`/${request.business.slug}`} className={`${secondaryButton} text-ate-text-primary`}>
              <Store size={14} aria-hidden="true" /> Ver negocio
            </Link>
          )}
          {wa && (
            <a
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              className={`${secondaryButton} text-ate-text-primary`}
            >
              <MessageCircle size={14} aria-hidden="true" /> WhatsApp
            </a>
          )}
          {staff && onSaveNote && (
            <button
              type="button"
              onClick={() => setNoteOpen((value) => !value)}
              className={`${secondaryButton} text-ate-text-primary`}
            >
              <StickyNote size={14} aria-hidden="true" /> Nota
            </button>
          )}
          {staff && onStatus && request.status !== "attended" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onStatus("attended")}
              className={`${secondaryButton} text-ate-text-primary`}
            >
              <CheckCircle2 size={14} aria-hidden="true" /> Atendida
            </button>
          )}
          {staff && onStatus && request.status !== "cancelled" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onStatus("cancelled")}
              className={`${secondaryButton} text-ate-red`}
            >
              <XCircle size={14} aria-hidden="true" /> Cancelar
            </button>
          )}
          {staff && onStatus && request.status !== "pending" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onStatus("pending")}
              className={`${secondaryButton} text-ate-text-primary`}
            >
              <RotateCcw size={14} aria-hidden="true" /> Reabrir
            </button>
          )}
        </div>
      </div>

      {noteOpen && staff && onSaveNote && (
        <div className="mt-3">
          <label
            htmlFor={`request-note-${request.id}`}
            className="block text-ate-2xs font-semibold text-ate-text-secondary mb-1"
          >
            Nota interna
          </label>
          <textarea
            id={`request-note-${request.id}`}
            value={note}
            onChange={(event) => setNote(event.target.value.slice(0, 1000))}
            rows={2}
            className="w-full rounded-ate-md bg-ate-bg-input border border-ate-border p-2 text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong"
          />
          <div className="flex justify-end gap-2 mt-2">
            <button
              type="button"
              onClick={() => {
                setNote(request.internal_note || "");
                setNoteOpen(false);
              }}
              className={`${secondaryButton} text-ate-text-primary`}
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={saveNote}
              className="inline-flex items-center justify-center rounded-ate-pill bg-ate-ink px-3 py-2 text-ate-2xs font-semibold text-white ue-touch-target disabled:opacity-50"
            >
              Guardar nota
            </button>
          </div>
        </div>
      )}
    </article>
  );
};

export default OrderRequestCard;
