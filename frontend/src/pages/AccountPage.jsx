import { useAuth } from "../contexts/AuthContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { apiClient } from "../services/apiClient.js";
import { AuthShell, secondaryBtn } from "../components/ui.jsx";

const AccountPage = () => {
  const { user, logout, isSuperAdmin, businessRoles, isDriver } = useAuth();
  const { push } = useToast();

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
    <AuthShell title="Mi cuenta" subtitle={name} backTo="/">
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
        <h2 className="text-ate-sm font-semibold text-ate-text-primary mb-2">Tus roles</h2>
        <ul className="space-y-1.5 text-ate-sm text-ate-text-secondary">
          <li>Cliente</li>
          {businessRoles.map((b) => (
            <li key={b.id}>Admin de {b.name}</li>
          ))}
          {isDriver && <li>Repartidor</li>}
          {isSuperAdmin && <li className="text-ate-amber font-semibold">Super admin</li>}
        </ul>
      </section>

      <button className={secondaryBtn} onClick={logout}>
        Cerrar sesión
      </button>
    </AuthShell>
  );
};

export default AccountPage;