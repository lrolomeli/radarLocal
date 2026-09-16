import { Link } from "react-router-dom";
import { MapPin, ChevronRight, ShoppingBag, ShieldCheck, Store, Inbox, Truck, Navigation } from "lucide-react";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { apiClient } from "../services/apiClient.js";
import { becomeDriver } from "../services/driverService.js";
import { useAddressGate } from "../hooks/useAddressGate.js";
import AddressWizard from "../components/address/AddressWizard.jsx";
import { secondaryBtn } from "../components/ui.jsx";

const chip =
  "rounded-ate-pill border border-ate-border bg-ate-bg-badge px-3 py-1 text-ate-2xs font-semibold text-ate-text-secondary";

const AccountPage = () => {
  const { user, logout, isSuperAdmin, businessRoles, isDriver } = useAuth();
  const { push } = useToast();
  const gate = useAddressGate();

  const name = `${user?.first_name || ""} ${user?.last_name || ""}`.trim() || "Usuario";

  const resendVerification = async () => {
    try {
      await apiClient.post("/auth/resend-verification");
      push("Correo de verificación enviado", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  const startOrder = () => {
    gate.requireAddress(() => push("El checkout llega en la Fase 6", "info"));
  };

  const requestDriver = async () => {
    try {
      const { url, message } = await becomeDriver();
      push(message, "info", 6000);
      window.open(url, "_blank", "noopener");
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
        <Link to="/mis-ordenes" className="flex items-center gap-3 p-4 text-ate-text-primary no-underline">
          <span className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-badge">
            <Inbox size={18} />
          </span>
          <span className="flex-1 text-ate-sm font-semibold">Mis pedidos</span>
          <ChevronRight size={18} className="text-ate-text-hint" />
        </Link>
      </section>

      {businessRoles.length > 0 && (
        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border mb-4 overflow-hidden">
          <Link to={isSuperAdmin ? "/admin" : "/cuenta/negocios"} className="flex items-center gap-3 p-4 text-ate-text-primary no-underline">
            <span className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-badge">
              <Store size={18} />
            </span>
            <span className="flex-1 text-ate-sm font-semibold">
              {businessRoles.length === 1 ? businessRoles[0].name : `Mis negocios (${businessRoles.length})`}
            </span>
            <ChevronRight size={18} className="text-ate-text-hint" />
          </Link>
        </section>
      )}

      {isDriver ? (
        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border mb-4 overflow-hidden">
          <Link to="/repartidor" className="flex items-center gap-3 p-4 text-ate-text-primary no-underline">
            <span className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-badge">
              <Truck size={18} />
            </span>
            <span className="flex-1 text-ate-sm font-semibold">Panel repartidor</span>
            <ChevronRight size={18} className="text-ate-text-hint" />
          </Link>
        </section>
      ) : (
        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border mb-4 overflow-hidden">
          <button
            type="button"
            onClick={requestDriver}
            className="w-full flex items-center gap-3 p-4 text-ate-text-primary bg-transparent border-none cursor-pointer text-left"
          >
            <span className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-badge">
              <Navigation size={18} />
            </span>
            <span className="flex-1">
              <span className="block text-ate-sm font-semibold">Quiero ser repartidor</span>
              <span className="block text-ate-2xs text-ate-text-hint">
                Te contactamos por WhatsApp para tu entrenamiento.
              </span>
            </span>
            <ChevronRight size={18} className="text-ate-text-hint" />
          </button>
        </section>
      )}

      {isSuperAdmin && (
        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border mb-4 overflow-hidden">
          <Link to="/super" className="flex items-center gap-3 p-4 text-ate-text-primary no-underline">
            <span className="grid place-items-center w-9 h-9 rounded-full bg-ate-amber-bg">
              <ShieldCheck size={18} className="text-ate-amber" />
            </span>
            <span className="flex-1 text-ate-sm font-semibold">Panel super admin</span>
            <ChevronRight size={18} className="text-ate-text-hint" />
          </Link>
        </section>
      )}

      <button
        type="button"
        onClick={startOrder}
        className="w-full rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold ue-touch-target inline-flex items-center justify-center gap-2 mb-4"
      >
        <ShoppingBag size={18} /> Pedir a domicilio
      </button>
      {!gate.hasAddress && (
        <p className="text-ate-xs text-ate-text-hint text-center -mt-2 mb-4">
          Necesitas una dirección de entrega para pedir.
        </p>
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

      <AddressWizard {...gate.gateProps} />
    </main>
  );
};

export default AccountPage;