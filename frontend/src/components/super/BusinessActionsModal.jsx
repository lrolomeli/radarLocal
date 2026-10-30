import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Eye,
  EyeOff,
  ExternalLink,
  LayoutDashboard,
  Pause,
  Play,
  ShieldCheck,
  Store,
  Trash2,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";
import { businessService } from "../../services/businessService.js";
import { superUserService } from "../../services/superUserService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import BusinessLogo from "../../ui/BusinessLogo.jsx";
import Sheet from "../../ui/Sheet.jsx";
import BusinessStatusChips from "./BusinessStatusChips.jsx";
import { formatPrice } from "../../utils/units.js";

const sectionClass = "rounded-ate-lg border border-ate-border bg-ate-bg-card p-3.5";
const sectionTitleClass =
  "flex items-center gap-1.5 text-ate-xs font-bold text-ate-text-primary m-0 mb-2.5";
const primaryBtn =
  "ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-2xs font-semibold px-3 py-2 disabled:opacity-40";
const secondaryBtn =
  "ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-2xs font-semibold px-3 py-2 disabled:opacity-40 inline-flex items-center justify-center gap-1";

const memberName = (member) =>
  [member.first_name, member.last_name].filter(Boolean).join(" ") || member.email || "Usuario";

const BusinessActionsModal = ({
  business,
  onClose,
  onTogglePublish,
  onRequestUnpublish,
  onTogglePaused,
  onToggleExempt,
  onToggleHomeHidden,
  onRequestDelete,
}) => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [pickUser, setPickUser] = useState("");
  const [busy, setBusy] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentNote, setPaymentNote] = useState("");

  const { data: detail, isLoading } = useQuery({
    queryKey: ["super", "businesses", business.id],
    queryFn: () => businessService.get(business.id),
  });
  const { data: users = [] } = useQuery({
    queryKey: ["super", "users", ""],
    queryFn: () => superUserService.list(""),
  });
  const { data: commissionData } = useQuery({
    queryKey: ["super", "businesses", business.id, "commission"],
    queryFn: () => businessService.getCommission(business.id),
  });

  const current = detail || business;
  const members = detail?.members || [];
  const availableUsers = users.filter(
    (user) => !members.some((member) => member.uid === user.uid)
  );

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
    await queryClient.invalidateQueries({ queryKey: ["super", "users"] });
  };

  const assignUser = async () => {
    if (!pickUser) return;
    setBusy(true);
    try {
      await superUserService.assignBusiness(pickUser, { business_id: business.id });
      await refresh();
      setPickUser("");
      push("Usuario asignado", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const selfFulfillment = async (action, reason) => {
    setBusy(true);
    try {
      await businessService.setSelfFulfillment(current.id, { action, reason });
      await refresh();
      await queryClient.invalidateQueries({
        queryKey: ["super", "businesses", business.id, "commission"],
      });
      const labels = {
        approve: "Tienda independiente aprobada",
        reject: "Solicitud rechazada",
        suspend: "Entrega propia y pickup suspendidos",
        restore: "Entrega propia y pickup restaurados",
      };
      push(labels[action] || "Permiso actualizado", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const registerPayment = async () => {
    const amount = Number(paymentAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return push("Ingresa un monto válido", "error");
    }
    setBusy(true);
    try {
      await businessService.registerCommissionPayment(current.id, {
        amount,
        method: paymentMethod,
        reference: paymentReference,
        note: paymentNote,
      });
      await queryClient.invalidateQueries({
        queryKey: ["super", "businesses", business.id, "commission"],
      });
      setPaymentAmount("");
      setPaymentReference("");
      setPaymentNote("");
      push("Pago registrado", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const removeUser = async (member) => {
    setBusy(true);
    try {
      await superUserService.removeBusiness(member.uid, { business_id: business.id });
      await refresh();
      push("Usuario quitado", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      label={`Gestionar ${current.name}`}
      zIndex={650}
      panelClassName="flex flex-col lg:max-w-2xl lg:max-h-[85vh]"
    >
      <div className="shrink-0 px-5 pt-5 pb-3 border-b border-ate-border">
        <div className="flex items-start gap-3">
          {current.active ? (
            <Link to={`/${current.slug}`} className="shrink-0">
              <BusinessLogo logo={current.logo} className="w-12 h-12 rounded-ate-md" />
            </Link>
          ) : (
            <BusinessLogo logo={current.logo} className="w-12 h-12 rounded-ate-md shrink-0" />
          )}
          <div className="flex-1 min-w-0">
            {current.active ? (
              <Link
                to={`/${current.slug}`}
                className="block text-ate-base font-bold text-ate-text-primary m-0 truncate no-underline"
              >
                {current.name}
              </Link>
            ) : (
              <h2 className="text-ate-base font-bold text-ate-text-primary m-0 truncate">
                {current.name}
              </h2>
            )}
            <p className="text-ate-2xs text-ate-text-hint m-0 truncate">/{current.slug}</p>
            <BusinessStatusChips business={current} className="mt-1.5" />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="shrink-0 bg-transparent border-none text-ate-text-secondary cursor-pointer p-1"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
        <section className={sectionClass}>
          <h3 className={sectionTitleClass}>
            <UserRound size={14} /> Usuarios asignados
          </h3>

          {isLoading ? (
            <p className="text-ate-2xs text-ate-text-hint m-0 mb-3">Cargando usuarios…</p>
          ) : members.length ? (
            <ul className="list-none p-0 m-0 space-y-2 mb-3">
              {members.map((member) => (
                <li
                  key={member.uid}
                  className="flex items-center gap-2 rounded-ate-lg border border-ate-border bg-ate-bg-badge px-2.5 py-2"
                >
                  <span className="grid place-items-center w-7 h-7 shrink-0 rounded-full bg-ate-bg-card text-ate-2xs font-bold text-ate-text-secondary">
                    {(member.first_name || "?").charAt(0).toUpperCase()}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-ate-2xs font-semibold text-ate-text-primary truncate">
                      {memberName(member)}
                    </span>
                    <span className="block text-ate-3xs text-ate-text-hint truncate">
                      {member.phone || member.email} · {member.role || "admin"}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => removeUser(member)}
                    disabled={busy}
                    aria-label={`Quitar a ${memberName(member)}`}
                    className="grid place-items-center w-8 h-8 shrink-0 rounded-full bg-ate-bg-card text-ate-red border-none cursor-pointer disabled:opacity-40"
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ate-2xs text-ate-text-hint m-0 mb-3">
              No hay usuarios asignados.
            </p>
          )}

          <div className="flex gap-1.5">
            <select
              value={pickUser}
              onChange={(e) => setPickUser(e.target.value)}
              disabled={busy || !availableUsers.length}
              aria-label="Usuario a asignar"
              className="flex-1 h-10 px-2 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-2xs text-ate-text-primary focus:outline-none disabled:opacity-50"
            >
              <option value="">
                {availableUsers.length ? "Asignar usuario…" : "Todos los usuarios ya están asignados"}
              </option>
              {availableUsers.map((user) => (
                <option key={user.uid} value={user.uid}>
                  {[user.first_name, user.last_name].filter(Boolean).join(" ") ||
                    user.email ||
                    user.phone}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={assignUser}
              disabled={busy || !pickUser}
              className={`${primaryBtn} inline-flex items-center gap-1`}
            >
              <UserPlus size={12} /> Asignar
            </button>
          </div>
        </section>

        <section className={sectionClass}>
          <h3 className={sectionTitleClass}>
            <Eye size={14} /> Estado y accesos
          </h3>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-ate-2xs text-ate-text-secondary">Publicación</span>
              {current.active ? (
                <button
                  type="button"
                  onClick={() => onRequestUnpublish(current)}
                  className={`${secondaryBtn} text-ate-amber`}
                >
                  <EyeOff size={12} /> Despublicar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onTogglePublish(current)}
                  className={secondaryBtn}
                >
                  <Eye size={12} /> Publicar
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-ate-2xs text-ate-text-secondary">Pedidos</span>
              <button
                type="button"
                onClick={() => onTogglePaused(current)}
                className={`${secondaryBtn} ${
                  current.orders_paused ? "text-ate-green" : "text-ate-amber"
                }`}
              >
                {current.orders_paused ? (
                  <>
                    <Play size={12} /> Reanudar pedidos
                  </>
                ) : (
                  <>
                    <Pause size={12} /> Pausar pedidos
                  </>
                )}
              </button>
            </div>
            {current.orders_paused && (
              <p className="text-ate-2xs text-ate-text-hint m-0">
                La tienda sigue visible como cerrada y no recibe pedidos.
              </p>
            )}

            <div className="flex items-center justify-between gap-2">
              <span className="text-ate-2xs text-ate-text-secondary">
                Límite de reputación
              </span>
              <button
                type="button"
                onClick={() => onToggleExempt(current)}
                className={`${secondaryBtn} ${
                  current.reputation_exempt ? "text-ate-amber" : ""
                }`}
              >
                <ShieldCheck size={12} />
                {current.reputation_exempt ? "Quitar exención" : "Sin límite"}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-ate-2xs text-ate-text-secondary">Home</span>
              <button
                type="button"
                onClick={() => onToggleHomeHidden(current)}
                className={`${secondaryBtn} ${
                  current.home_hidden ? "text-ate-amber" : ""
                }`}
              >
                {current.home_hidden ? (
                  <>
                    <Eye size={12} /> Mostrar en home
                  </>
                ) : (
                  <>
                    <EyeOff size={12} /> Ocultar del home
                  </>
                )}
              </button>
            </div>
            {current.home_hidden && (
              <p className="text-ate-2xs text-ate-text-hint m-0">
                No aparece en el home, pero sigue visible en el directorio y el mapa.
              </p>
            )}
          </div>
        </section>

        <section className={sectionClass}>
          <h3 className={sectionTitleClass}>
            <Store size={14} /> Tienda independiente
          </h3>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-ate-2xs text-ate-text-secondary">Estado</span>
              <span className="text-ate-2xs font-semibold text-ate-text-primary">
                {current.self_fulfillment_status === "approved"
                  ? "Aprobada"
                  : current.self_fulfillment_status === "requested"
                  ? "Solicitud pendiente"
                  : current.self_fulfillment_status === "suspended"
                  ? "Suspendida"
                  : "No solicitada"}
              </span>
            </div>

            {current.self_fulfillment_status === "requested" && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => selfFulfillment("approve")}
                  disabled={busy}
                  className={primaryBtn}
                >
                  Aprobar
                </button>
                <button
                  type="button"
                  onClick={() => selfFulfillment("reject")}
                  disabled={busy}
                  className={`${secondaryBtn} text-ate-red`}
                >
                  Rechazar
                </button>
              </div>
            )}

            {current.self_fulfillment_status === "approved" && (
              <button
                type="button"
                onClick={() => selfFulfillment("suspend", "manual")}
                disabled={busy}
                className={`${secondaryBtn} text-ate-amber`}
              >
                Suspender entrega propia y pickup
              </button>
            )}

            {current.self_fulfillment_status === "suspended" && (
              <button
                type="button"
                onClick={() => selfFulfillment("restore")}
                disabled={busy}
                className={`${secondaryBtn} text-ate-green`}
              >
                Restaurar permiso
              </button>
            )}

            {commissionData?.commission && (
              <div className="rounded-ate-md bg-ate-bg-badge border border-ate-border p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-ate-2xs text-ate-text-secondary">Saldo pendiente</span>
                  <span className="text-ate-2xs font-bold text-ate-text-primary">
                    {formatPrice(commissionData.commission.balance)}
                  </span>
                </div>
                {Number(commissionData.commission.overdue) > 0 && (
                  <span className="block text-ate-2xs text-ate-red mt-1">
                    Vencido: {formatPrice(commissionData.commission.overdue)}
                  </span>
                )}
                {Number(commissionData.commission.balance) > 0 && (
                  <div className="mt-2 space-y-1.5">
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                      placeholder="Monto del pago"
                      className="w-full h-9 px-2 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-2xs text-ate-text-primary"
                    />
                    <div className="flex gap-1.5">
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="h-9 flex-1 px-2 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-2xs text-ate-text-primary"
                      >
                        <option value="cash">Efectivo</option>
                        <option value="transfer">Transferencia</option>
                        <option value="other">Otro</option>
                      </select>
                      <input
                        value={paymentReference}
                        onChange={(e) => setPaymentReference(e.target.value)}
                        placeholder="Referencia"
                        className="h-9 flex-1 px-2 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-2xs text-ate-text-primary"
                      />
                    </div>
                    <input
                      value={paymentNote}
                      onChange={(e) => setPaymentNote(e.target.value)}
                      placeholder="Nota (opcional)"
                      className="w-full h-9 px-2 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-2xs text-ate-text-primary"
                    />
                    <button
                      type="button"
                      onClick={registerPayment}
                      disabled={busy}
                      className={`${primaryBtn} w-full`}
                    >
                      Registrar pago
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        <section className={sectionClass}>
          <h3 className={sectionTitleClass}>
            <LayoutDashboard size={14} /> Accesos
          </h3>
          <div className="grid gap-2 sm:grid-cols-2">
            <Link
              to={`/admin/${current.id}/pedidos`}
              className={`${primaryBtn} no-underline inline-flex items-center justify-center gap-1`}
            >
              <LayoutDashboard size={12} /> Entrar al panel
            </Link>
            {current.active && (
              <Link
                to={`/${current.slug}`}
                className={`${secondaryBtn} no-underline`}
              >
                <ExternalLink size={12} /> Ver página
              </Link>
            )}
          </div>
        </section>

        <section className={`${sectionClass} border-ate-red/30`}>
          <h3 className={`${sectionTitleClass} text-ate-red`}>
            <Trash2 size={14} /> Zona de eliminación
          </h3>
          <p className="text-ate-2xs text-ate-text-hint m-0 mb-2.5">
            Se eliminará el negocio y su información asociada. No se puede deshacer.
          </p>
          <button
            type="button"
            onClick={() => onRequestDelete(current)}
            className="ue-touch-target w-full rounded-ate-lg border border-ate-red/40 bg-ate-bg-card text-ate-red text-ate-2xs font-semibold px-3 py-2 inline-flex items-center justify-center gap-1"
          >
            <Trash2 size={12} /> Eliminar negocio
          </button>
        </section>
      </div>
    </Sheet>
  );
};

export default BusinessActionsModal;
