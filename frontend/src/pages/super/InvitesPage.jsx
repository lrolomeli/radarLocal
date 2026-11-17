import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Link2, MessageCircle, Plus, Trash2 } from "lucide-react";
import { useToast } from "../../contexts/ToastContext.jsx";
import { businessRequestService } from "../../services/businessRequestService.js";
import EmptyState from "../../ui/EmptyState.jsx";
import ErrorState from "../../ui/ErrorState.jsx";

const initialForm = {
  type: "business",
  max_uses: 1,
  expires_in_days: 30,
  business_name: "",
  neighborhood: "",
};

const inviteStatus = (invite) => {
  if (invite.expires_at && new Date(invite.expires_at) < new Date()) return "Expirada";
  if (invite.uses >= invite.max_uses) return "Agotada";
  return "Activa";
};

const InvitesPage = () => {
  const { push } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(initialForm);

  const invites = useQuery({
    queryKey: ["super", "invites"],
    queryFn: () => businessRequestService.admin.invites(),
  });

  const create = useMutation({
    mutationFn: () =>
      businessRequestService.admin.createInvite({
        type: form.type,
        max_uses: Number(form.max_uses) || 1,
        expires_in_days: Number(form.expires_in_days) || 30,
        prefill:
          form.type === "business"
            ? {
                business_name: form.business_name.trim(),
                neighborhood: form.neighborhood.trim(),
              }
            : {},
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["super", "invites"] });
      setForm((prev) => ({ ...prev, business_name: "", neighborhood: "" }));
      push("Invitación creada", "success");
    },
    onError: (error) => push(error.message, "error"),
  });

  const revoke = useMutation({
    mutationFn: (id) => businessRequestService.admin.revokeInvite(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["super", "invites"] });
      push("Invitación revocada", "success");
    },
    onError: (error) => push(error.message, "error"),
  });

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const linkFor = (invite) => {
    const path =
      invite.path ||
      (invite.type === "business"
        ? `/negocios/registro?invite=${invite.token}`
        : `/auth/register?invite=${invite.token}`);
    return `${window.location.origin}${path}`;
  };

  const copy = async (invite) => {
    const link = linkFor(invite);
    try {
      await navigator.clipboard.writeText(link);
      push("Enlace copiado", "success");
    } catch {
      window.prompt("Copia el enlace", link);
    }
  };

  const share = (invite) => {
    const link = linkFor(invite);
    const text = encodeURIComponent(`Te invito a Aytencargo: ${link}`);
    window.open(`https://wa.me/?text=${text}`, "_blank", "noopener,noreferrer");
  };

  const rows = invites.data || [];

  return (
    <div className="pb-10">
      <div>
        <h1 className="m-0 text-ate-lg font-bold text-ate-text-primary">Invitaciones</h1>
        <p className="m-0 text-ate-xs text-ate-text-hint">
          Genera enlaces para invitar negocios o exploradores. Copia y comparte por WhatsApp.
        </p>
      </div>

      <section className="mt-3 rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <h2 className="m-0 text-ate-sm font-bold text-ate-text-primary">Nueva invitación</h2>
        <div className="grid gap-3 mt-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1">
            <span className="text-ate-xs font-semibold text-ate-text-secondary">Tipo</span>
            <select
              value={form.type}
              onChange={(event) => setField("type", event.target.value)}
              className="px-3 py-2 rounded-ate-sm border border-ate-border bg-ate-bg-input text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong"
            >
              <option value="business">Negocio</option>
              <option value="explorer">Explorador</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-ate-xs font-semibold text-ate-text-secondary">Usos</span>
            <input
              type="number"
              min="1"
              max="100"
              value={form.max_uses}
              onChange={(event) => setField("max_uses", event.target.value)}
              className="px-3 py-2 rounded-ate-sm border border-ate-border bg-ate-bg-input text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-ate-xs font-semibold text-ate-text-secondary">Expira (días)</span>
            <input
              type="number"
              min="1"
              max="365"
              value={form.expires_in_days}
              onChange={(event) => setField("expires_in_days", event.target.value)}
              className="px-3 py-2 rounded-ate-sm border border-ate-border bg-ate-bg-input text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong"
            />
          </label>
        </div>

        {form.type === "business" && (
          <div className="grid gap-3 mt-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-ate-xs font-semibold text-ate-text-secondary">
                Negocio (opcional)
              </span>
              <input
                value={form.business_name}
                onChange={(event) => setField("business_name", event.target.value)}
                placeholder="Nombre para prellenar"
                className="px-3 py-2 rounded-ate-sm border border-ate-border bg-ate-bg-input text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-ate-xs font-semibold text-ate-text-secondary">
                Colonia (opcional)
              </span>
              <input
                value={form.neighborhood}
                onChange={(event) => setField("neighborhood", event.target.value)}
                placeholder="Colonia para prellenar"
                className="px-3 py-2 rounded-ate-sm border border-ate-border bg-ate-bg-input text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong"
              />
            </label>
          </div>
        )}

        <button
          type="button"
          onClick={() => create.mutate()}
          disabled={create.isPending}
          className="mt-3 inline-flex items-center gap-1.5 rounded-ate-lg bg-ate-ink px-3 py-2 text-ate-2xs font-bold text-white disabled:opacity-50"
        >
          <Plus size={14} /> {create.isPending ? "Creando…" : "Generar invitación"}
        </button>
      </section>

      <section className="mt-3">
        {invites.isLoading ? (
          <div className="h-24 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
        ) : invites.isError ? (
          <ErrorState
            title="No pudimos cargar las invitaciones"
            description="Revisa tu conexión e intenta de nuevo."
            onRetry={invites.refetch}
          />
        ) : !rows.length ? (
          <EmptyState
            icon={Link2}
            title="Sin invitaciones"
            description="Genera la primera y compártela por WhatsApp."
          />
        ) : (
          <ul className="list-none p-0 m-0 space-y-2">
            {rows.map((invite) => {
              const status = inviteStatus(invite);
              const link = linkFor(invite);
              return (
                <li
                  key={invite.id}
                  className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="m-0 text-ate-sm font-semibold text-ate-text-primary">
                        {invite.type === "business" ? "Negocio" : "Explorador"} ·{" "}
                        {invite.uses}/{invite.max_uses} usos
                      </p>
                      <p className="m-0 text-ate-2xs text-ate-text-hint break-all">{link}</p>
                      <p className="m-0 text-ate-2xs text-ate-text-hint">
                        {status}
                        {invite.expires_at
                          ? ` · vence ${new Intl.DateTimeFormat("es-MX", {
                              dateStyle: "medium",
                            }).format(new Date(invite.expires_at))}`
                          : ""}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-ate-pill px-2 py-0.5 text-ate-3xs font-semibold ${
                        status === "Activa"
                          ? "bg-ate-green/10 text-ate-green"
                          : "bg-ate-bg-badge text-ate-text-hint"
                      }`}
                    >
                      {status}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <button
                      type="button"
                      onClick={() => copy(invite)}
                      className="inline-flex items-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-page px-3 py-2 text-ate-2xs font-bold text-ate-text-primary"
                    >
                      <Copy size={13} /> Copiar
                    </button>
                    <button
                      type="button"
                      onClick={() => share(invite)}
                      className="inline-flex items-center gap-1.5 rounded-ate-lg bg-ate-green px-3 py-2 text-ate-2xs font-bold text-white"
                    >
                      <MessageCircle size={13} /> WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm("¿Revocar esta invitación?")) revoke.mutate(invite.id);
                      }}
                      disabled={revoke.isPending}
                      className="inline-flex items-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-page px-3 py-2 text-ate-2xs font-bold text-ate-red disabled:opacity-50"
                    >
                      <Trash2 size={13} /> Revocar
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};

export default InvitesPage;
