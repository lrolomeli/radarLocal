import { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useCart } from "../contexts/CartContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { apiClient } from "../services/apiClient.js";
import { readFrom } from "../utils/authRedirect.js";
import { usePageMeta } from "../hooks/usePageMeta.js";
import { AuthShell, Field, PasswordField, inputClass, primaryBtn } from "../components/ui.jsx";

const LoginPage = () => {
  usePageMeta({
    title: "Entrar",
    description: "Inicia sesión en Aytencargo para pedir a tus negocios favoritos.",
  });
  const { login } = useAuth();
  const { items } = useCart();
  const { push } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = readFrom(location, items.length ? "/carrito" : "/");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const verified = new URLSearchParams(location.search).get("verified") === "1";

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiClient.post("/auth/login", { identifier, password });
      login(data.token, data);
      push("Sesión iniciada", "success");
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Bienvenido de vuelta" subtitle="Inicia sesión con tu teléfono o correo" showBack>
      {verified && (
        <div className="mb-4 rounded-ate-lg bg-ate-amber-bg border border-ate-amber/30 px-4 py-3 text-ate-sm text-ate-amber">
          Email verificado. Ya puedes iniciar sesión.
        </div>
      )}
      <form onSubmit={onSubmit} noValidate>
        <Field label="Teléfono o correo">
          <input
            className={inputClass}
            type="text"
            inputMode="text"
            autoComplete="username"
            autoCapitalize="none"
            placeholder="Ej. 3312345678 o correo@ejemplo.mx"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoFocus
          />
        </Field>
        <PasswordField
          label="Contraseña"
          placeholder="Tu contraseña"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && <p className="text-ate-sm text-ate-red mb-4">{error}</p>}
        <button className={primaryBtn} disabled={loading || !identifier || !password}>
          {loading ? "Entrando…" : "Iniciar sesión"}
        </button>
      </form>
      <p className="text-center text-ate-sm text-ate-text-secondary mt-6">
        ¿No tienes cuenta?{" "}
        <Link to="/auth/register" state={{ from }} className="text-ate-text-link font-semibold">
          Regístrate
        </Link>
      </p>
    </AuthShell>
  );
};

export default LoginPage;