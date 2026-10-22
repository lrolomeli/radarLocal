import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  ShieldCheck,
  Store,
  Truck,
  ShieldAlert,
  UserPlus,
  UserMinus,
  MessageCircle,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { superUserService, totpService } from "../../services/superUserService.js";
import { businessService } from "../../services/businessService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import TotpPromptModal from "../../components/super/TotpPromptModal.jsx";
import ConfirmDialog from "../../ui/ConfirmDialog.jsx";

const UsersPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get("q") || "");
  const [businessPick, setBusinessPick] = useState({});
  const [totpAction, setTotpAction] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [view, setView] = useState(() => (searchParams.get("view") === "requests" ? "requests" : "all"));

  const { data: totp } = useQuery({ queryKey: ["totp", "status"], queryFn: () => totpService.status() });
  const { data: businesses } = useQuery({
    queryKey: ["super", "businesses"],
    queryFn: () => businessService.list(),
  });
  const { data: users, isLoading } = useQuery({
    queryKey: ["super", "users", search],
    queryFn: () => superUserService.list(search),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["super", "users"] });

  useOrderEvents({
    onEvent: (event, payload) => {
      if (event === "driver_request") {
        const name = [payload?.user?.first_name, payload?.user?.last_name].filter(Boolean).join(" ");
        push(`Nueva solicitud de repartidor${name ? `: ${name}` : ""}`, "info", 6000);
      }
    },
  });

  const businessName = useMemo(
    () => Object.fromEntries((businesses || []).map((b) => [b.id, b.name])),
    [businesses]
  );

  const run = (title, description, action, successMessage = "Cambio aplicado") =>
    setTotpAction({ title, description, action, successMessage });

  const requests = (users || []).filter((user) => user.driver_requested && !user.driver);
  const shownUsers = view === "requests" ? requests : users || [];

  const dismissRequest = async (user) => {
    try {
      await superUserService.dismissDriverRequest(user.uid);
      push("Solicitud descartada", "success");
      refresh();
    } catch (err) {
      push(err.message, "error");
    }
  };

  const totalActions = (user) => {
    const items = [];
    const selected = businessPick[user.uid];

    items.push(
      <div key="assign" className="flex gap-1.5">
        <select
          value={selected || ""}
          onChange={(e) => setBusinessPick((prev) => ({ ...prev, [user.uid]: e.target.value }))}
          className="flex-1 h-9 px-2 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-2xs text-ate-text-primary focus:outline-none"
          aria-label={`Negocio para ${user.first_name}`}
        >
          <option value="">Asignar negocio…</option>
          {(businesses || []).map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!selected}
          onClick={() =>
            run(
              "Asignar negocio",
              `${user.first_name} será admin de ${businessName[selected]}`,
              (totp) =>
                superUserService.assignBusiness(user.uid, {
                  business_id: Number(selected),
                  totp,
                })
            )
          }
          className="shrink-0 px-3 rounded-ate-lg bg-ate-black text-white text-ate-2xs font-semibold disabled:opacity-40 inline-flex items-center gap-1"
        >
          <UserPlus size={12} /> Asignar
        </button>
      </div>
    );

    if (user.driver) {
      items.push(
        <button
          key="driver"
          type="button"
          onClick={() =>
            run(
              user.driver.active ? "Desactivar repartidor" : "Activar repartidor",
              `${user.first_name} ${user.last_name}`,
              (totp) =>
                superUserService.makeDriver(user.uid, { totp, active: !user.driver.active })
            )
          }
          className="px-3 h-9 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-2xs font-semibold text-ate-text-primary inline-flex items-center gap-1"
        >
          <Truck size={12} /> {user.driver.active ? "Desactivar repartidor" : "Activar repartidor"}
        </button>
      );
      items.push(
        <div key="level" className="flex items-center gap-1.5 h-9 px-2.5 rounded-ate-lg border border-ate-border bg-ate-bg-card">
          <Star size={12} className="text-ate-amber fill-ate-amber" />
          <span className="text-ate-2xs text-ate-text-secondary">Nivel</span>
          <input
            type="number"
            min="0"
            max="11"
            step="1"
            defaultValue={user.driver.reputation_level ?? 0}
            onBlur={(e) => {
              const value = Number(e.target.value);
              const current = user.driver.reputation_level ?? 0;
              if (Number.isInteger(value) && value >= 0 && value <= 11 && value !== current) {
                run(
                  "Cambiar nivel de reputación",
                  `${user.first_name} ${user.last_name} · nivel ${current} → ${value}`,
                  (totp) => superUserService.setDriverLevel(user.uid, { level: value, totp })
                );
              } else if (value !== current) {
                e.target.value = current;
              }
            }}
            className="w-12 h-7 px-1 text-ate-2xs text-center rounded-ate-sm border border-ate-border bg-ate-bg-badge text-ate-text-primary outline-none"
            aria-label={`Nivel de reputación de ${user.first_name}`}
          />
        </div>
      );
    } else {
      items.push(
        <button
          key="make-driver"
          type="button"
          onClick={() =>
            run(
              "Hacer repartidor",
              `${user.first_name} ${user.last_name}`,
              (totp) => superUserService.makeDriver(user.uid, { totp, active: true })
            )
          }
          className="px-3 h-9 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-2xs font-semibold text-ate-text-primary inline-flex items-center gap-1"
        >
          <Truck size={12} /> Hacer repartidor
        </button>
      );

      if (user.driver_requested) {
        items.push(
          <button
            key="dismiss-request"
            type="button"
            onClick={() => dismissRequest(user)}
            className="px-3 h-9 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-2xs font-semibold text-ate-red inline-flex items-center gap-1"
          >
            <X size={12} /> Descartar
          </button>
        );
        items.push(
          <a
            key="driver-whatsapp"
            href={`https://wa.me/52${String(user.phone || "").replace(/\D/g, "")}`}
            target="_blank"
            rel="noreferrer"
            className="px-3 h-9 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-2xs font-semibold text-ate-text-secondary inline-flex items-center gap-1 no-underline"
          >
            <MessageCircle size={12} /> WhatsApp
          </a>
        );
      }
    }

    if (!user.is_super_admin) {
      items.push(
        <button
          key="delete"
          type="button"
          onClick={() => setToDelete(user)}
          className="px-3 h-9 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-2xs font-semibold text-ate-red inline-flex items-center gap-1"
        >
          <Trash2 size={12} /> Eliminar
        </button>
      );
    }

    return items;
  };

  const handleDelete = () => {
    const user = toDelete;
    if (!user) return;
    setToDelete(null);
    run(
      "Eliminar usuario",
      `${user.first_name} ${user.last_name} y todos sus pedidos, cupones, direcciones y reportes se borrarán definitivamente.`,
      (totp) => superUserService.remove(user.uid, { totp }),
      "Usuario eliminado"
    );
  };

  return (
    <div className="pb-10">
      {totp && !totp.enabled && (
        <div className="flex items-start gap-2 rounded-ate-lg bg-ate-amber-bg border border-ate-border p-3 mb-4">
          <ShieldAlert size={16} className="text-ate-amber shrink-0 mt-0.5" />
          <p className="text-ate-xs text-ate-text-secondary m-0">
            Los cambios de rol exigen TOTP.{" "}
            <Link to="/super/seguridad" className="text-ate-text-link font-semibold">
              Configúralo ahora
            </Link>
            .
          </p>
        </div>
      )}

      <div className="relative mb-4">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ate-text-hint" />
        <input
          className="w-full h-11 pl-9 pr-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong"
          placeholder="Buscar por nombre, correo o teléfono…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setView("all")}
          className={`rounded-ate-pill px-3 py-1.5 text-ate-2xs font-semibold border ${
            view === "all"
              ? "bg-ate-black text-white border-ate-black"
              : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
          }`}
        >
          Todos
        </button>
        <button
          type="button"
          onClick={() => setView("requests")}
          className={`rounded-ate-pill px-3 py-1.5 text-ate-2xs font-semibold border ${
            view === "requests"
              ? "bg-ate-black text-white border-ate-black"
              : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
          }`}
        >
          Solicitudes ({requests.length})
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-32 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
          ))}
        </div>
      ) : shownUsers.length ? (
        <ul className="list-none p-0 m-0 space-y-3">
          {shownUsers.map((user) => (
            <li key={user.uid} className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
              <div className="flex items-start gap-3">
                <span className="grid place-items-center w-10 h-10 shrink-0 rounded-full bg-ate-bg-badge text-ate-sm font-bold text-ate-text-secondary">
                  {(user.first_name || "?").charAt(0).toUpperCase()}
                </span>
                <div className="flex-1 min-w-0">
                  <span className="block text-ate-sm font-semibold text-ate-text-primary truncate">
                    {user.first_name} {user.last_name}
                  </span>
                  <span className="block text-ate-2xs text-ate-text-hint truncate">
                    {user.phone} · {user.email}
                  </span>

                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {user.is_super_admin && (
                      <span className="inline-flex items-center gap-1 rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold bg-ate-amber-bg text-ate-amber">
                        <ShieldCheck size={11} /> Super admin
                      </span>
                    )}
                    {user.suspended && (
                      <span className="rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold bg-ate-red/10 text-ate-red">
                        Suspendido
                      </span>
                    )}
                    {user.driver && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold ${
                          user.driver.active ? "bg-ate-green/10 text-ate-green" : "bg-ate-bg-badge text-ate-text-hint"
                        }`}
                      >
                        <Truck size={11} /> Repartidor {user.driver.active ? "activo" : "inactivo"}
                      </span>
                    )}
                    {user.driver_requested && !user.driver && (
                      <span className="inline-flex items-center gap-1 rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold bg-ate-amber-bg text-ate-amber">
                        <Truck size={11} /> Solicita ser repartidor
                      </span>
                    )}
                    {user.totp_enabled && (
                      <span className="rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold bg-ate-bg-badge text-ate-text-secondary">
                        TOTP
                      </span>
                    )}
                  </div>

                  {user.businesses?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {user.businesses.map((business) => (
                        <span
                          key={business.id}
                          className="inline-flex items-center gap-1 rounded-ate-pill pl-2 pr-1 py-0.5 text-ate-2xs bg-ate-bg-badge text-ate-text-secondary"
                        >
                          <Store size={11} /> {business.name}
                          <button
                            type="button"
                            aria-label={`Quitar ${business.name}`}
                            onClick={() =>
                              run(
                                "Quitar negocio",
                                `${user.first_name} dejará de ser admin de ${business.name}`,
                                (totp) =>
                                  superUserService.removeBusiness(user.uid, {
                                    business_id: business.id,
                                    totp,
                                  })
                              )
                            }
                            className="grid place-items-center w-4 h-4 rounded-full bg-ate-bg-card text-ate-red border-none cursor-pointer"
                          >
                            <X size={10} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 mt-3">{totalActions(user)}</div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-8 text-center">
          <UserMinus size={26} className="mx-auto mb-2 text-ate-text-hint" />
          <p className="text-ate-sm text-ate-text-secondary m-0">
            {view === "requests" ? "No hay solicitudes de repartidor." : "Sin usuarios que coincidan."}
          </p>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Eliminar usuario"
        message={`¿Eliminar a ${toDelete?.first_name} ${toDelete?.last_name}? Se borrarán su cuenta, sus pedidos como cliente o repartidor, cupones, direcciones y reportes de fraude. Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />

      {totpAction && (
        <TotpPromptModal
          title={totpAction.title}
          description={totpAction.description}
          onClose={() => setTotpAction(null)}
          onConfirm={async (code) => {
            await totpAction.action(code);
            push(totpAction.successMessage, "success");
            refresh();
          }}
        />
      )}
    </div>
  );
};

export default UsersPage;
