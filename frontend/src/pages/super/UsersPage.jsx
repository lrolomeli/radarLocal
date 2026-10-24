import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Search, ShieldAlert, UserMinus } from "lucide-react";
import { superUserService, totpService } from "../../services/superUserService.js";
import { businessService } from "../../services/businessService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import EmptyState from "../../ui/EmptyState.jsx";
import TotpPromptModal from "../../components/super/TotpPromptModal.jsx";
import UserActionsModal from "../../components/super/UserActionsModal.jsx";
import UserRoleChips from "../../components/super/UserRoleChips.jsx";
import ConfirmDialog from "../../ui/ConfirmDialog.jsx";

const UsersPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get("q") || "");
  const [totpAction, setTotpAction] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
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

  const refreshSelected = async (uid) => {
    if (!uid) return;
    try {
      setSelectedUser(await superUserService.get(uid));
    } catch {
      setSelectedUser(null);
    }
  };

  useOrderEvents({
    onEvent: (event, payload) => {
      if (event === "driver_request") {
        const name = [payload?.user?.first_name, payload?.user?.last_name].filter(Boolean).join(" ");
        push(`Nueva solicitud de repartidor${name ? `: ${name}` : ""}`, "info", 6000);
      }
    },
  });

  const run = (title, description, action, successMessage = "Cambio aplicado") =>
    setTotpAction({ title, description, action, successMessage });

  const requests = (users || []).filter((user) => user.driver_requested && !user.driver);
  const shownUsers = view === "requests" ? requests : users || [];

  const dismissRequest = async (user) => {
    try {
      await superUserService.dismissDriverRequest(user.uid);
      push("Solicitud descartada", "success");
      refresh();
      refreshSelected(user.uid);
    } catch (err) {
      push(err.message, "error");
    }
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
              ? "bg-ate-ink text-white border-ate-black"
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
              ? "bg-ate-ink text-white border-ate-black"
              : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
          }`}
        >
          Solicitudes ({requests.length})
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
          ))}
        </div>
      ) : shownUsers.length ? (
        <ul className="list-none p-0 m-0 space-y-1.5">
          {shownUsers.map((user) => (
            <li key={user.uid}>
              <button
                type="button"
                onClick={() => setSelectedUser(user)}
                className="w-full text-left rounded-ate-lg bg-ate-bg-card border border-ate-border px-3 py-2.5 flex items-center gap-2.5"
              >
                <span className="grid place-items-center w-8 h-8 shrink-0 rounded-full bg-ate-bg-badge text-ate-2xs font-bold text-ate-text-secondary">
                  {(user.first_name || "?").charAt(0).toUpperCase()}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-ate-xs font-semibold text-ate-text-primary truncate">
                    {user.first_name} {user.last_name}
                  </span>
                  <span className="block text-ate-2xs text-ate-text-hint truncate">
                    {user.phone} · {user.email}
                  </span>
                  <UserRoleChips user={user} summary className="mt-1" />
                </span>
                <ChevronRight size={16} className="shrink-0 text-ate-text-hint" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={UserMinus}
          title={view === "requests" ? "No hay solicitudes de repartidor." : "Sin usuarios que coincidan."}
          description={
            view === "requests"
              ? "Las solicitudes para ser repartidor aparecerán aquí."
              : "Prueba con otro nombre, teléfono o correo."
          }
        />
      )}

      {selectedUser && (
        <UserActionsModal
          key={selectedUser.uid}
          user={selectedUser}
          businesses={businesses || []}
          onClose={() => setSelectedUser(null)}
          onRun={run}
          onDismissRequest={dismissRequest}
          onRequestDelete={(user) => {
            setSelectedUser(null);
            setToDelete(user);
          }}
        />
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
            await refreshSelected(selectedUser?.uid);
          }}
        />
      )}
    </div>
  );
};

export default UsersPage;
