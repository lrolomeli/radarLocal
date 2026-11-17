import { useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, ChevronRight, KeyRound, ShieldCheck, Store, Ticket } from "lucide-react";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { apiClient } from "../services/apiClient.js";
import { useAddressGate } from "../hooks/useAddressGate.js";
import AddressWizard from "../components/address/AddressWizard.jsx";
import ChangePasswordModal from "../components/security/ChangePasswordModal.jsx";
import { securityService } from "../services/securityService.js";
import { secondaryBtn } from "../components/ui.jsx";

const chip =
  "rounded-ate-pill border border-ate-border bg-ate-bg-badge px-3 py-1 text-ate-2xs font-semibold text-ate-text-secondary";

const AccountPage = () => {
  const { user, logout, isSuperAdmin, businessRoles } = useAuth();
  const { push } = useToast();
  const gate = useAddressGate();
  const [showPassword, setShowPassword] = useState(false);

  const name = `${user?.first_name || ""} ${user?.last_name || ""}`.trim() || "Usuario";

  const resendVerification = async () => {
    try {
      await apiClient.post("/auth/resend-verification");
      push("Correo de verificación enviado", "success");
    } catch (err) {
      push(err.message, "error");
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
              : "Crear tienda"}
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

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <h2 className="text-ate-sm font-semibold text-ate-text-primary mb-2">Tus roles</h2>
        <div className="flex flex-wrap gap-2">
          <span className={chip}>Cliente</span>
          {businessRoles.length > 0 && (
            <span className={chip}>
              {businessRoles.length === 1 ? "1 negocio" : `${businessRoles.length} negocios`}
            </span>
          )}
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

      <AddressWizard {...gate.gateProps} />
    </main>
  );
};

export default AccountPage;