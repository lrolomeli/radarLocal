import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, MessageCircle, ShieldCheck, UserCheck, X } from "lucide-react";
import { businessService } from "../../services/businessService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import EmptyState from "../../ui/EmptyState.jsx";
import Dialog from "../../ui/Dialog.jsx";
import BusinessLogo from "../../ui/BusinessLogo.jsx";

const RELATIONSHIP_LABELS = {
  owner: "Dueño",
  manager: "Encargado",
  representative: "Representante legal",
  other: "Otro",
};

const STATUS_FILTERS = [
  { value: "pending", label: "Pendientes" },
  { value: "", label: "Todos" },
];

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" }).format(
        new Date(value)
      )
    : "";

const accountName = (claim) =>
  [claim.user_first_name, claim.user_last_name].filter(Boolean).join(" ") ||
  claim.user_email ||
  claim.user_phone ||
  "Cuenta sin nombre";

const ClaimsPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [status, setStatus] = useState("pending");
  const [reviewing, setReviewing] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: claims = [], isLoading } = useQuery({
    queryKey: ["super", "business-claims", status],
    queryFn: () => businessService.claims(status || undefined),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["super", "business-claims"] });
    queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
  };

  const review = async (claim, action, rejectionReason = null) => {
    setSaving(true);
    try {
      await businessService.reviewClaim(claim.id, {
        action,
        ...(rejectionReason ? { reason: rejectionReason } : {}),
      });
      push(action === "approve" ? "Perfil autorizado" : "Reclamo rechazado", "success");
      setRejecting(null);
      setReason("");
      refresh();
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
      setReviewing(null);
    }
  };

  return (
    <div className="pb-24">
      <div className="mb-4">
        <h2 className="m-0 text-ate-lg font-bold text-ate-text-primary">Reclamos de negocios</h2>
        <p className="m-0 mt-1 text-ate-xs text-ate-text-hint">
          Autoriza el uso de datos de perfiles reclamados. La aprobación es manual.
        </p>
      </div>

      <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
        {STATUS_FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setStatus(item.value)}
            className={`shrink-0 rounded-ate-pill border px-3 py-1.5 text-ate-2xs font-semibold ${
              status === item.value
                ? "border-ate-black bg-ate-ink text-white"
                : "border-ate-border bg-ate-bg-card text-ate-text-secondary"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-36 animate-skeleton-pulse rounded-ate-lg border border-ate-border bg-ate-bg-card"
            />
          ))}
        </div>
      ) : claims.length ? (
        <ul className="m-0 grid list-none gap-3 p-0 xl:grid-cols-2">
          {claims.map((claim) => (
            <li
              key={claim.id}
              className="rounded-ate-lg border border-ate-border bg-ate-bg-card p-4"
            >
              <div className="flex items-start gap-3">
                <BusinessLogo
                  logo={claim.business_logo}
                  className="h-10 w-10 shrink-0 rounded-ate-md"
                />
                <div className="min-w-0 flex-1">
                  <p className="m-0 truncate text-ate-sm font-bold text-ate-text-primary">
                    {claim.business_name}
                  </p>
                  <p className="m-0 truncate text-ate-2xs text-ate-text-hint">
                    /{claim.business_slug} · {claim.business_consent_status}
                  </p>
                  {claim.user_id && (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-ate-pill border border-ate-border bg-ate-bg-badge px-2 py-0.5 text-ate-3xs font-semibold text-ate-text-secondary">
                      <UserCheck size={11} /> Cuenta registrada
                    </span>
                  )}
                </div>
                <span
                  className={`shrink-0 rounded-ate-pill border px-2 py-0.5 text-ate-3xs font-semibold ${
                    claim.status === "pending"
                      ? "border-ate-amber/40 bg-ate-amber-bg text-ate-amber"
                      : claim.status === "approved"
                        ? "border-ate-green/40 bg-ate-green-bg text-ate-green"
                        : "border-ate-red/40 bg-ate-red-bg text-ate-red"
                  }`}
                >
                  {claim.status === "pending"
                    ? "Pendiente"
                    : claim.status === "approved"
                      ? "Aprobado"
                      : "Rechazado"}
                </span>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-2 text-ate-2xs">
                <div>
                  <dt className="m-0 text-ate-text-hint">Solicitante</dt>
                  <dd className="m-0 font-semibold text-ate-text-primary">
                    {claim.claimant_name}
                  </dd>
                </div>
                <div>
                  <dt className="m-0 text-ate-text-hint">Relación</dt>
                  <dd className="m-0 font-semibold text-ate-text-primary">
                    {RELATIONSHIP_LABELS[claim.relationship] || claim.relationship}
                  </dd>
                </div>
                <div>
                  <dt className="m-0 text-ate-text-hint">Teléfono</dt>
                  <dd className="m-0 font-semibold text-ate-text-primary">{claim.phone}</dd>
                </div>
                <div>
                  <dt className="m-0 text-ate-text-hint">Fecha</dt>
                  <dd className="m-0 font-semibold text-ate-text-primary">
                    {formatDate(claim.created_at)}
                  </dd>
                </div>
                {claim.user_id && (
                  <div className="col-span-2">
                    <dt className="m-0 text-ate-text-hint">Cuenta</dt>
                    <dd className="m-0 font-semibold text-ate-text-primary">
                      {accountName(claim)}
                      {[claim.user_email, claim.user_phone].filter(Boolean).length > 0
                        ? ` · ${[claim.user_email, claim.user_phone].filter(Boolean).join(" · ")}`
                        : ""}
                    </dd>
                  </div>
                )}
              </dl>

              {claim.email && (
                <p className="m-0 mt-2 text-ate-2xs text-ate-text-secondary">{claim.email}</p>
              )}
              {claim.message && (
                <p className="m-0 mt-2 rounded-ate-lg bg-ate-bg-input p-2 text-ate-2xs text-ate-text-secondary">
                  {claim.message}
                </p>
              )}
              {claim.rejection_reason && (
                <p className="m-0 mt-2 text-ate-2xs text-ate-red">
                  Motivo: {claim.rejection_reason}
                </p>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href={`https://wa.me/52${claim.phone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex ue-touch-target items-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-card px-3 py-2 text-ate-2xs font-semibold text-ate-text-primary no-underline"
                >
                  <MessageCircle size={14} /> WhatsApp
                </a>
                {claim.status === "pending" && (
                  <>
                    <button
                      type="button"
                      onClick={() => review(claim, "approve")}
                      disabled={saving || reviewing === claim.id}
                      className="inline-flex ue-touch-target items-center gap-1.5 rounded-ate-lg bg-ate-ink px-3 py-2 text-ate-2xs font-semibold text-white disabled:opacity-40"
                    >
                      <Check size={14} /> Aprobar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRejecting(claim);
                        setReason("");
                      }}
                      disabled={saving}
                      className="inline-flex ue-touch-target items-center gap-1.5 rounded-ate-lg border border-ate-red/40 bg-ate-red-bg px-3 py-2 text-ate-2xs font-semibold text-ate-red disabled:opacity-40"
                    >
                      <X size={14} /> Rechazar
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={ShieldCheck}
          title={status === "pending" ? "No hay reclamos pendientes." : "No hay reclamos."}
          description="Los reclamos de perfiles aparecerán aquí para su revisión."
        />
      )}

      <Dialog
        open={Boolean(rejecting)}
        onClose={() => setRejecting(null)}
        label="Rechazar reclamo"
        zIndex={720}
        panelClassName="p-5"
      >
        <h2 className="m-0 text-ate-md font-bold text-ate-text-primary">Rechazar reclamo</h2>
        <p className="m-0 mt-1 text-ate-xs text-ate-text-secondary">
          {rejecting?.claimant_name} · {rejecting?.business_name}
        </p>
        <label className="mt-3 block">
          <span className="mb-1 block text-ate-2xs font-semibold text-ate-text-secondary">
            Motivo (opcional)
          </span>
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={500}
            className="min-h-24 w-full rounded-ate-lg border border-ate-border bg-ate-bg-input px-3 py-2 text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong"
          />
        </label>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setRejecting(null)}
            className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card px-3 py-2 text-ate-sm font-semibold text-ate-text-primary"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => review(rejecting, "reject", reason.trim() || null)}
            disabled={saving}
            className="flex-1 ue-touch-target rounded-ate-lg bg-ate-red px-3 py-2 text-ate-sm font-semibold text-white disabled:opacity-40"
          >
            {saving ? "Rechazando…" : "Rechazar"}
          </button>
        </div>
      </Dialog>
    </div>
  );
};

export default ClaimsPage;
