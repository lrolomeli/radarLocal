import { useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, ChevronRight, KeyRound, Navigation, ShieldCheck, Store, Ticket } from "lucide-react";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { apiClient } from "../services/apiClient.js";
import { requestDriver } from "../services/driverService.js";
import { useAddressGate } from "../hooks/useAddressGate.js";
import AddressWizard from "../components/address/AddressWizard.jsx";
import ChangePasswordModal from "../components/security/ChangePasswordModal.jsx";
import DriverTermsDialog from "../components/DriverTermsDialog.jsx";
import driverTerms from "../content/legal/driverTerms.js";
import { securityService } from "../services/securityService.js";
import { secondaryBtn } from "../components/ui.jsx";
import { formatPrice } from "../utils/units.js";

const chip =
  "rounded-ate-pill border border-ate-border bg-ate-bg-badge px-3 py-1 text-ate-2xs font-semibold text-ate-text-secondary";

const AccountPage = () => {
  const { user, logout, isSuperAdmin, businessRoles, isDriver, refreshUser, reputation } = useAuth();
  const { push } = useToast();
  const gate = useAddressGate();
  const [justRequested, setJustRequested] = useState(false);
  const [sending, setSending] = useState(false);
  const [showDriverTerms, setShowDriverTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const name = `${user?.first_name || ""} ${user?.last_name || ""}`.trim() || "Usuario";
  const requested = justRequested || Boolean(user?.driver_requested);
  const level = reputation?.level ?? 0;
  const points = reputation?.points ?? 0;
  const limit = reputation?.limit ?? 0;
  const levelFloor = reputation?.level_floor ?? 0;
  const nextLevelPoints = reputation?.next_level_points ?? 0;
  const levelSpan = nextLevelPoints - levelFloor;
  const progressPct = levelSpan > 0 ? Math.max(0, Math.min(100, ((points - levelFloor) / levelSpan) * 100)) : 0;
  const negativePoints = reputation?.negative_points ?? 0;
  const suspended = reputation?.suspended === true;
  const suspendedPermanent = reputation?.suspended_permanent === true;
  const suspendedUntil = reputation?.suspended_until ? new Date(reputation.suspended_until) : null;
  const suspensionText = suspendedPermanent
    ? "Tu cuenta está suspendida permanentemente por múltiples reportes de pedido fraudulento. Contacta a soporte."
    : suspended && suspendedUntil
      ? `Tu cuenta está suspendida hasta el ${new Intl.DateTimeFormat("es-MX", {
          dateStyle: "long",
          timeStyle: "short",
        }).format(suspendedUntil)} por un reporte de pedido fraudulento. Contacta a soporte.`
      : "Tienes un reporte de pedido fraudulento registrado. Evita otro para no quedar suspendido permanentemente.";

  const resendVerification = async () => {
    try {
      await apiClient.post("/auth/resend-verification");
      push("Correo de verificación enviado", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  const requestDriverAccount = () => {
    if (requested || sending) return;
    setShowDriverTerms(true);
  };

  const submitDriverRequest = async () => {
    if (sending) return;
    setSending(true);
    try {
      const { message } = await requestDriver({
        terms_accepted: true,
        terms_version: driverTerms.version,
      });
      setJustRequested(true);
      setShowDriverTerms(false);
      push(message, "info", 8000);
      refreshUser();
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="min-h-screen bg-ate-bg-page px-4 pt-4 pb-10 animate-fade-slide-up">
      <p className="text-ate-sm text-ate-text-secondary m-0 mb-4">{name}</p>
      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <dl className="space-y-2 text-ate-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-ate-text-hint">Correo</dt>
            <dd className="text-ate-text-primary text-right break-all">{user?.email}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ate-text-hint">Teléfono</dt>
            <dd className="text-ate-text-primary">{user?.phone}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ate-text-hint">Email verificado</dt>
            <dd className="text-ate-text-primary">
              {user?.email_verified ? (
                <span className="text-ate-green font-semibold">Sí</span>
              ) : (
                <span className="text-ate-amber font-semibold">No</span>
              )}
            </dd>
          </div>
        </dl>
        {!user?.email_verified && (
          <button className={`${secondaryBtn} mt-4`} onClick={resendVerification}>
            Reenviar verificación de email
          </button>
        )}
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <h2 className="text-ate-sm font-semibold text-ate-text-primary m-0">Reputación</h2>
        <div className="flex items-baseline justify-between gap-4 mt-2">
          <span className="text-ate-sm font-semibold text-ate-text-primary">Nivel {level}</span>
          <span className="text-ate-xs text-ate-text-hint">
            {points} / {nextLevelPoints} pts
          </span>
        </div>
        <p className="text-ate-2xs text-ate-text-hint mt-1 mb-0">
          Cada nivel aumenta tu saldo límite para tus compras.
        </p>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progressPct)}
          aria-label={`Progreso al nivel ${level + 1}`}
          className="mt-2 w-full h-2 rounded-ate-pill bg-ate-bg-badge overflow-hidden"
        >
          <div
            className="h-full rounded-ate-pill bg-ate-amber"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <dl className="mt-3 space-y-2 text-ate-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-ate-text-hint">Límite de compra</dt>
            <dd className="m-0 text-ate-text-primary font-semibold">{formatPrice(limit)}</dd>
          </div>
        </dl>
        {negativePoints > 0 && (
          <div className="mt-3">
            <div className="h-2 w-full rounded-ate-pill bg-ate-red" aria-hidden="true" />
            <p className="text-ate-2xs text-ate-red mt-2 mb-0">
              <span className="font-semibold">
                {negativePoints} {negativePoints === 1 ? "reporte negativo" : "reportes negativos"}.
              </span>{" "}
              {suspensionText}
            </p>
          </div>
        )}
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border mb-4 overflow-hidden">
        <Link
          to="/cuenta/direcciones"
          className="flex items-center gap-3 p-4 text-ate-text-primary no-underline"
        >
          <span className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-badge">
            <MapPin size={18} />
          </span>
          <span className="flex-1 text-ate-sm font-semibold">Mis direcciones</span>
          <span className="text-ate-xs text-ate-text-hint">
            {gate.hasAddress ? gate.activeAddress.label || "Activa" : "Sin dirección"}
          </span>
          <ChevronRight size={18} className="text-ate-text-hint" />
        </Link>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border mb-4 overflow-hidden">
        <Link
          to="/cuenta/seguridad"
          className="flex items-center gap-3 p-4 text-ate-text-primary no-underline"
        >
          <span className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-badge">
            <ShieldCheck size={18} />
          </span>
          <span className="flex-1 text-ate-sm font-semibold">Seguridad</span>
          <span className="text-ate-xs text-ate-text-hint">
            {user?.totp_enabled || user?.email_otp_enabled ? "2FA activo" : "Sin segundo factor"}
          </span>
          <ChevronRight size={18} className="text-ate-text-hint" />
        </Link>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border mb-4 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowPassword(true)}
          className="w-full flex items-center gap-3 p-4 bg-transparent border-none cursor-pointer text-left"
        >
          <span className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-badge">
            <KeyRound size={18} className="text-ate-text-primary" />
          </span>
          <span className="flex-1 text-ate-sm font-semibold text-ate-text-primary">
            Cambiar contraseña
          </span>
          <ChevronRight size={18} className="text-ate-text-hint" />
        </button>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border mb-4 overflow-hidden">
        <Link
          to="/cuenta/negocios"
          className="flex items-center gap-3 p-4 text-ate-text-primary no-underline"
        >
          <span className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-badge">
            <Store size={18} />
          </span>
          <span className="flex-1 text-ate-sm font-semibold">Mis negocios</span>
          <span className="text-ate-xs text-ate-text-hint">
            {businessRoles.length
              ? businessRoles.length === 1
                ? "1 negocio"
                : `${businessRoles.length} negocios`
              : "Crear negocio"}
          </span>
          <ChevronRight size={18} className="text-ate-text-hint" />
        </Link>
      </section>

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border mb-4 overflow-hidden">
        <Link
          to="/cupones"
          className="flex items-center gap-3 p-4 text-ate-text-primary no-underline"
        >
          <span className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-badge">
            <Ticket size={18} />
          </span>
          <span className="flex-1 text-ate-sm font-semibold">Mis cupones</span>
          <span className="text-ate-xs text-ate-text-hint">Envío gratis</span>
          <ChevronRight size={18} className="text-ate-text-hint" />
        </Link>
      </section>

      {!isDriver && (
        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border mb-4 overflow-hidden">
          <button
            type="button"
            onClick={requestDriverAccount}
            disabled={requested || sending}
            className="w-full flex items-center gap-3 p-4 bg-transparent border-none cursor-pointer text-left disabled:cursor-default"
          >
            <span className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-badge">
              <Navigation size={18} className="text-ate-text-primary" />
            </span>
            <span className="flex-1">
              <span
                className={`block text-ate-sm font-semibold ${
                  requested ? "text-ate-text-hint" : "text-ate-text-primary"
                }`}
              >
                {requested
                  ? "Ya se ha enviado tu solicitud para ser repartidor"
                  : "Quiero ser repartidor"}
              </span>
              {!requested && (
                <span className="block text-ate-2xs text-ate-text-hint">
                  Revisaremos tu solicitud y te avisaremos cómo continuar.
                </span>
              )}
            </span>
          </button>
        </section>
      )}

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <h2 className="text-ate-sm font-semibold text-ate-text-primary mb-2">Tus roles</h2>
        <div className="flex flex-wrap gap-2">
          <span className={chip}>Cliente</span>
          {businessRoles.length > 0 && (
            <span className={chip}>
              {businessRoles.length === 1 ? "1 negocio" : `${businessRoles.length} negocios`}
            </span>
          )}
          {isDriver && <span className={chip}>Repartidor</span>}
          {isSuperAdmin && (
            <span className={`${chip} border-ate-amber/40 text-ate-amber`}>Super admin</span>
          )}
        </div>
      </section>

      <button className={secondaryBtn} onClick={logout}>
        Cerrar sesión
      </button>

      {showPassword && (
        <ChangePasswordModal
          onClose={() => setShowPassword(false)}
          onSubmit={async (currentPassword, newPassword) => {
            await securityService.changePassword(currentPassword, newPassword);
            push("Contraseña actualizada", "success");
          }}
        />
      )}

      <DriverTermsDialog
        open={showDriverTerms}
        loading={sending}
        onClose={() => setShowDriverTerms(false)}
        onAccept={submitDriverRequest}
      />

      <AddressWizard {...gate.gateProps} />
    </main>
  );
};

export default AccountPage;