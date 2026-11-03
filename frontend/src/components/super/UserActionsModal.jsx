import { useEffect, useState } from "react";
import {
  Clock,
  Lock,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  Star,
  Store,
  Trash2,
  Truck,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";
import { superUserService } from "../../services/superUserService.js";
import UserRoleChips, { isUserSuspended } from "./UserRoleChips.jsx";
import Sheet from "../../ui/Sheet.jsx";
import DriverLevelBadge from "../driver/DriverLevelBadge.jsx";
import DriverRatingSummary from "../driver/DriverRatingSummary.jsx";
import { DRIVER_MAX_LEVEL } from "../../utils/driverLevel.js";
import { formatPrice } from "../../utils/units.js";

const sectionClass = "rounded-ate-lg border border-ate-border bg-ate-bg-card p-3.5";
const sectionTitleClass = "flex items-center gap-1.5 text-ate-xs font-bold text-ate-text-primary m-0 mb-2.5";
const primaryBtn =
  "ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-2xs font-semibold px-3 py-2 disabled:opacity-40";
const secondaryBtn =
  "ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-2xs font-semibold px-3 py-2 disabled:opacity-40";

const formatDate = (value) => {
  if (!value) return null;
  return new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value)
  );
};

const DriverCommission = ({ uid }) => {
  const [ledger, setLedger] = useState(null);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");

  const load = () => {
    superUserService
      .getDriverCommission(uid)
      .then(setLedger)
      .catch((err) => setError(err.message));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  const pay = async () => {
    setError("");
    try {
      const next = await superUserService.registerDriverCommissionPayment(uid, {
        amount: Number(amount),
        method: "cash",
      });
      setLedger(next);
      setAmount("");
    } catch (err) {
      setError(err.message);
    }
  };

  if (!ledger) return null;

  return (
    <div className="rounded-ate-md bg-ate-bg-badge border border-ate-border p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-ate-2xs text-ate-text-secondary">Comisión pendiente</span>
        <span className="text-ate-2xs font-bold text-ate-text-primary">
          {formatPrice(ledger.balance)}
        </span>
      </div>
      {Number(ledger.overdue) > 0 && (
        <span className="block text-ate-2xs text-ate-red mt-1">
          Vencido: {formatPrice(ledger.overdue)}
        </span>
      )}
      {Number(ledger.balance) > 0 && (
        <div className="mt-2 flex gap-1.5">
          <input
            type="number"
            min="0"
            step="0.5"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Monto"
            className="h-9 flex-1 px-2 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-2xs text-ate-text-primary"
          />
          <button type="button" onClick={pay} className={`${secondaryBtn} py-1.5`}>
            Registrar pago
          </button>
        </div>
      )}
      {error && <span className="block text-ate-2xs text-ate-red mt-1">{error}</span>}
    </div>
  );
};

const UserActionsModal = ({
  user,
  businesses = [],
  onClose,
  onRun,
  onDismissRequest,
  onRequestDelete,
  onResetTotp,
}) => {
  const [pickBusiness, setPickBusiness] = useState("");
  const [level, setLevel] = useState(user.driver?.level ?? 0);
  const [suspendMode, setSuspendMode] = useState("temporary");
  const [days, setDays] = useState("7");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const suspended = isUserSuspended(user);
  const fullName = [user.first_name, user.last_name].filter(Boolean).join(" ") || "Usuario";

  const assignBusiness = () => {
    const business = businesses.find((item) => String(item.id) === String(pickBusiness));
    if (!business) return;
    onRun(
      () =>
        superUserService.assignBusiness(user.uid, {
          business_id: Number(business.id),
        }),
      "Negocio asignado"
    );
    setPickBusiness("");
  };

  const removeBusiness = (business) => {
    onRun(
      () => superUserService.removeBusiness(user.uid, { business_id: business.id }),
      "Negocio quitado"
    );
  };

  const toggleDriver = () => {
    const nextActive = !user.driver.active;
    onRun(
      () => superUserService.makeDriver(user.uid, { active: nextActive }),
      nextActive ? "Repartidor activado" : "Repartidor desactivado"
    );
  };

  const makeDriver = () => {
    onRun(
      () => superUserService.makeDriver(user.uid, { active: true }),
      "Repartidor activado"
    );
  };

  const saveLevel = () => {
    const current = user.driver?.level ?? 0;
    if (!Number.isInteger(level) || level < 0 || level > DRIVER_MAX_LEVEL) {
      setError(`El nivel debe ser un entero entre 0 y ${DRIVER_MAX_LEVEL}`);
      return;
    }
    if (level === current) return;
    setError("");
    onRun(
      () => superUserService.setDriverLevel(user.uid, { level }),
      "Nivel actualizado"
    );
  };

  const suspendUser = () => {
    if (reason.trim().length < 3) {
      setError("Describe el motivo de la suspensión");
      return;
    }

    let until = null;
    if (suspendMode === "temporary") {
      const parsedDays = Number(days);
      if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 365) {
        setError("Indica una duración entre 1 y 365 días");
        return;
      }
      until = new Date(Date.now() + parsedDays * 24 * 60 * 60 * 1000).toISOString();
    }

    setError("");
    onRun(
      () =>
        superUserService.setSuspension(user.uid, {
          suspended: true,
          reason: reason.trim(),
          permanent: suspendMode === "permanent",
          until,
        }),
      "Usuario suspendido"
    );
    setReason("");
  };

  const unlockUser = () => {
    onRun(
      () => superUserService.setSuspension(user.uid, { suspended: false }),
      "Usuario desbloqueado"
    );
  };

  return (
    <Sheet
      open
      onClose={onClose}
      label={`Acciones de ${fullName}`}
      zIndex={650}
      panelClassName="flex flex-col lg:max-w-2xl lg:max-h-[85vh]"
    >
        <div className="shrink-0 px-5 pt-5 pb-3 border-b border-ate-border">
          <div className="flex items-start gap-3">
            <span className="grid place-items-center w-11 h-11 shrink-0 rounded-full bg-ate-bg-badge text-ate-md font-bold text-ate-text-secondary">
              {(user.first_name || "?").charAt(0).toUpperCase()}
            </span>
            <div className="flex-1 min-w-0">
              <h2 className="text-ate-base font-bold text-ate-text-primary m-0 truncate">
                {fullName}
              </h2>
              <p className="text-ate-2xs text-ate-text-hint m-0 truncate">
                {user.phone} · {user.email}
              </p>
              <UserRoleChips user={user} className="mt-1.5" />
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
              <Store size={14} /> Negocios
            </h3>

            {user.businesses?.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {user.businesses.map((business) => (
                  <span
                    key={business.id}
                    className="inline-flex items-center gap-1 rounded-ate-pill pl-2 pr-1 py-0.5 text-ate-2xs bg-ate-bg-badge text-ate-text-secondary"
                  >
                    {business.name}
                    <button
                      type="button"
                      aria-label={`Quitar ${business.name}`}
                      onClick={() => removeBusiness(business)}
                      className="grid place-items-center w-4 h-4 rounded-full bg-ate-bg-card text-ate-red border-none cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-ate-2xs text-ate-text-hint m-0 mb-3">
                No administra ningún negocio.
              </p>
            )}

            <div className="flex gap-1.5">
              <select
                value={pickBusiness}
                onChange={(e) => setPickBusiness(e.target.value)}
                className="flex-1 h-10 px-2 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-2xs text-ate-text-primary focus:outline-none"
                aria-label="Negocio a asignar"
              >
                <option value="">Asignar negocio…</option>
                {businesses.map((business) => (
                  <option key={business.id} value={business.id}>
                    {business.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!pickBusiness}
                onClick={assignBusiness}
                className={`${primaryBtn} inline-flex items-center gap-1`}
              >
                <UserPlus size={12} /> Asignar
              </button>
            </div>
          </section>

          <section className={sectionClass}>
            <h3 className={sectionTitleClass}>
              <Truck size={14} /> Repartidor
            </h3>

            {user.driver ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <DriverLevelBadge level={user.driver.level} />
                  <DriverRatingSummary
                    average={user.driver.rating_average}
                    count={user.driver.rating_count}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-ate-2xs text-ate-text-secondary">
                    {user.driver.active ? "Activo para recibir pedidos" : "Inactivo"}
                  </span>
                  <button type="button" onClick={toggleDriver} className={secondaryBtn}>
                    {user.driver.active ? "Desactivar" : "Activar"}
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <Star size={12} className="text-ate-amber fill-ate-amber" />
                  <label htmlFor="driver-level" className="text-ate-2xs text-ate-text-secondary">
                    Nivel
                  </label>
                  <input
                    id="driver-level"
                    type="number"
                    min="0"
                    max={DRIVER_MAX_LEVEL}
                    step="1"
                    value={level}
                    onChange={(e) => setLevel(Number(e.target.value))}
                    className="w-14 h-8 px-1 text-ate-2xs text-center rounded-ate-sm border border-ate-border bg-ate-bg-badge text-ate-text-primary outline-none"
                  />
                  <button type="button" onClick={saveLevel} className={`${secondaryBtn} ml-auto py-1.5`}>
                    Guardar
                  </button>
                </div>
                <DriverCommission uid={user.uid} />
              </div>
            ) : (
              <button type="button" onClick={makeDriver} className={`${secondaryBtn} inline-flex items-center gap-1`}>
                <Truck size={12} /> Hacer repartidor
              </button>
            )}

            {user.driver_requested && !user.driver && (
              <div className="flex flex-wrap gap-2 mt-3">
                <button
                  type="button"
                  onClick={() => onDismissRequest(user)}
                  className={`${secondaryBtn} text-ate-red`}
                >
                  Descartar solicitud
                </button>
                <a
                  href={`https://wa.me/52${String(user.phone || "").replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className={`${secondaryBtn} inline-flex items-center gap-1 no-underline`}
                >
                  <MessageCircle size={12} /> WhatsApp
                </a>
              </div>
            )}
          </section>

          {!user.is_super_admin && (
            <section className={sectionClass}>
              <h3 className={sectionTitleClass}>
                <Lock size={14} /> Cuenta
              </h3>

              {(user.totp_enabled || user.email_otp_enabled) && (
                <div className="flex items-center justify-between gap-2 mb-2.5 rounded-ate-lg bg-ate-bg-badge p-2.5">
                  <span className="text-ate-2xs text-ate-text-secondary">
                    Segundo factor activo
                  </span>
                  <button
                    type="button"
                    onClick={() => onResetTotp(user)}
                    className={`${secondaryBtn} text-ate-red`}
                  >
                    Restablecer segundo factor
                  </button>
                </div>
              )}

              {suspended ? (
                <div className="space-y-2.5">
                  <div className="flex items-start gap-2 rounded-ate-lg bg-ate-red/10 p-2.5">
                    <ShieldAlert size={14} className="text-ate-red shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-ate-2xs font-semibold text-ate-red m-0">Cuenta suspendida</p>
                      <p className="text-ate-2xs text-ate-text-secondary m-0">
                        {user.suspension_reason || "Sin motivo registrado"}
                      </p>
                      <p className="text-ate-2xs text-ate-text-hint m-0">
                        {user.suspended_permanent
                          ? "Permanente"
                          : `Hasta ${formatDate(user.suspended_until)}`}
                      </p>
                    </div>
                  </div>
                  <button type="button" onClick={unlockUser} className={secondaryBtn}>
                    Desbloquear usuario
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows={2}
                    placeholder="Motivo del bloqueo"
                    className="w-full px-3 py-2 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-2xs text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong"
                    aria-label="Motivo del bloqueo"
                  />

                  <div className="flex gap-2" role="radiogroup" aria-label="Duración del bloqueo">
                    <label
                      className={`flex-1 inline-flex items-center gap-1.5 rounded-ate-lg border px-2.5 py-2 text-ate-2xs font-semibold cursor-pointer ${
                        suspendMode === "temporary"
                          ? "border-ate-border-strong bg-ate-bg-badge text-ate-text-primary"
                          : "border-ate-border bg-ate-bg-card text-ate-text-secondary"
                      }`}
                    >
                      <input
                        type="radio"
                        name="suspend-mode"
                        value="temporary"
                        checked={suspendMode === "temporary"}
                        onChange={() => setSuspendMode("temporary")}
                        className="accent-ate-black"
                      />
                      Temporal
                    </label>
                    <label
                      className={`flex-1 inline-flex items-center gap-1.5 rounded-ate-lg border px-2.5 py-2 text-ate-2xs font-semibold cursor-pointer ${
                        suspendMode === "permanent"
                          ? "border-ate-border-strong bg-ate-bg-badge text-ate-text-primary"
                          : "border-ate-border bg-ate-bg-card text-ate-text-secondary"
                      }`}
                    >
                      <input
                        type="radio"
                        name="suspend-mode"
                        value="permanent"
                        checked={suspendMode === "permanent"}
                        onChange={() => setSuspendMode("permanent")}
                        className="accent-ate-black"
                      />
                      Permanente
                    </label>
                  </div>

                  {suspendMode === "temporary" && (
                    <label className="flex items-center gap-2 text-ate-2xs text-ate-text-secondary">
                      <Clock size={14} />
                      Duración
                      <input
                        type="number"
                        min="1"
                        max="365"
                        step="1"
                        value={days}
                        onChange={(e) => setDays(e.target.value)}
                        className="w-16 h-8 px-1 text-ate-2xs text-center rounded-ate-sm border border-ate-border bg-ate-bg-badge text-ate-text-primary outline-none"
                        aria-label="Días de suspensión"
                      />
                      días
                    </label>
                  )}

                  <button
                    type="button"
                    onClick={suspendUser}
                    className="ue-touch-target w-full rounded-ate-lg bg-ate-red text-white text-ate-2xs font-semibold px-3 py-2"
                  >
                    Bloquear usuario
                  </button>
                </div>
              )}
            </section>
          )}

          {!user.is_super_admin && (
            <section className={`${sectionClass} border-ate-red/30`}>
              <h3 className={`${sectionTitleClass} text-ate-red`}>
                <Trash2 size={14} /> Zona de eliminación
              </h3>
              <p className="text-ate-2xs text-ate-text-hint m-0 mb-2.5">
                Se borrarán la cuenta, sus pedidos, cupones, direcciones y reportes. No se puede
                deshacer.
              </p>
              <button
                type="button"
                onClick={() => onRequestDelete(user)}
                className="ue-touch-target w-full rounded-ate-lg border border-ate-red/40 bg-ate-bg-card text-ate-red text-ate-2xs font-semibold px-3 py-2 inline-flex items-center justify-center gap-1"
              >
                <Trash2 size={12} /> Eliminar usuario
              </button>
            </section>
          )}

          {user.is_super_admin && (
            <div className="flex items-start gap-2 rounded-ate-lg bg-ate-amber-bg border border-ate-border p-3">
              <ShieldCheck size={14} className="text-ate-amber shrink-0 mt-0.5" />
              <p className="text-ate-2xs text-ate-text-secondary m-0">
                Las cuentas super admin no se pueden suspender ni eliminar desde este panel.
              </p>
            </div>
          )}

          {error && <p className="text-ate-xs text-ate-red m-0">{error}</p>}

          <p className="text-ate-2xs text-ate-text-hint m-0 flex items-center gap-1.5">
            <UserRound size={12} /> Las acciones administrativas usan la clave del panel.
          </p>
        </div>
    </Sheet>
  );
};

export default UserActionsModal;
