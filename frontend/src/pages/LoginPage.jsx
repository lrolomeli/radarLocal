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
  const [totpTicket, setTotpTicket] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const verified = new URLSearchParams(location.search).get("verified") === "1";

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiClient.post("/auth/login", { identifier, password });
      if (data.totp_required) {
        setTotpTicket(data.ticket);
        setTotpCode("");
        return;
      }
      login(data.token, data);
      push("Sesión iniciada", "success");
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const onTotpSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiClient.post("/auth/login/totp", {
        ticket: totpTicket,
        code: totpCode,
      });
      login(data.token, data);
      push("Sesión iniciada", "success");
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (totpTicket) {
    return (
      <AuthShell
        title="Verificación en dos pasos"
        subtitle="Ingresa el código de tu app de autenticación"
        showBack
      >
        <form onSubmit={onTotpSubmit} noValidate>
          <Field label="Código de 6 dígitos">
            <input
              className={`${inputClass} text-center text-ate-lg tracking-[0.4em] font-bold`}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
              autoFocus
            />
          </Field>
          {error && <p className="text-ate-sm text-ate-red mb-4">{error}</p>}
          <button className={primaryBtn} disabled={loading || totpCode.length !== 6}>
            {loading ? "Verificando…" : "Entrar"}
          </button>
          <button
            type="button"
            className="w-full mt-3 bg-transparent border-none text-ate-sm text-ate-text-secondary cursor-pointer"
            onClick={() => {
              setTotpTicket("");
              setTotpCode("");
              setError("");
            }}
          >
            Volver a las credenciales
          </button>
        </form>
      </AuthShell>
    );
  }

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