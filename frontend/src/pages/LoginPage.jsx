import { useEffect, useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useCart } from "../contexts/CartContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { apiClient } from "../services/apiClient.js";
import { readFrom } from "../utils/authRedirect.js";
import { usePageMeta } from "../hooks/usePageMeta.js";
import { AuthShell, Field, PasswordField, inputClass, primaryBtn, secondaryBtn } from "../components/ui.jsx";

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
  const [ticket, setTicket] = useState("");
  const [methods, setMethods] = useState([]);
  const [method, setMethod] = useState("");
  const [emailHint, setEmailHint] = useState("");
  const [emailSent, setEmailSent] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const verified = new URLSearchParams(location.search).get("verified") === "1";

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const timer = setTimeout(() => setResendIn((value) => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const finishLogin = (data) => {
    login(data.token, data);
    push("Sesión iniciada", "success");
    navigate(from, { replace: true });
  };

  const sendEmailCode = async (ticketValue) => {
    setSendingCode(true);
    setEmailSent(false);
    setError("");
    try {
      const data = await apiClient.post("/auth/login/email-code", { ticket: ticketValue });
      setEmailSent(true);
      setResendIn(60);
      if (data?.dev_code) push(`Código de desarrollo: ${data.dev_code}`, "info", 8000);
    } catch (err) {
      if (err.code === "second_factor_ticket_invalid") {
        resetFactor();
        setError("Tu verificación expiró. Inicia sesión de nuevo.");
      } else {
        setError(err.message);
      }
    } finally {
      setSendingCode(false);
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiClient.post("/auth/login", { identifier, password });
      if (data.two_factor_required) {
        setTicket(data.ticket);
        setMethods(data.methods || []);
        setEmailHint(data.email_hint || "");
        setCode("");
        const onlyMethod = data.methods?.length === 1 ? data.methods[0] : "";
        setMethod(onlyMethod);
        if (onlyMethod === "email") await sendEmailCode(data.ticket);
        return;
      }
      finishLogin(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const onFactorSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiClient.post("/auth/login/verify", { ticket, method, code });
      finishLogin(data);
    } catch (err) {
      if (err.code === "second_factor_ticket_invalid") {
        resetFactor();
        setError("Tu verificación expiró. Inicia sesión de nuevo.");
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const chooseMethod = async (nextMethod) => {
    setMethod(nextMethod);
    setCode("");
    setError("");
    if (nextMethod === "email") await sendEmailCode(ticket);
  };

  const backToMethods = () => {
    setMethod("");
    setCode("");
    setError("");
    setEmailSent(false);
    setResendIn(0);
  };

  const resetFactor = () => {
    setTicket("");
    setMethods([]);
    setMethod("");
    setEmailHint("");
    setEmailSent(false);
    setResendIn(0);
    setCode("");
    setError("");
  };

  if (ticket) {
    if (!method) {
      return (
        <AuthShell
          title="Verificación en dos pasos"
          subtitle="Elige cómo quieres confirmar tu identidad"
          showBack
          onBack={resetFactor}
        >
          <div className="space-y-2">
            {methods.includes("totp") && (
              <button
                type="button"
                onClick={() => chooseMethod("totp")}
                className={`${primaryBtn} w-full`}
              >
                Usar app de autenticación
              </button>
            )}
            {methods.includes("email") && (
              <button
                type="button"
                onClick={() => chooseMethod("email")}
                className={`${secondaryBtn} w-full`}
              >
                Recibir código por email
              </button>
            )}
          </div>
          <button
            type="button"
            className="w-full mt-4 bg-transparent border-none text-ate-sm text-ate-text-secondary cursor-pointer"
            onClick={resetFactor}
          >
            Volver a las credenciales
          </button>
        </AuthShell>
      );
    }

    return (
      <AuthShell
        title="Verificación en dos pasos"
        subtitle={
          method === "totp"
            ? "Ingresa el código de tu app de autenticación"
            : emailSent
              ? `Enviamos un código a ${emailHint || "tu correo"}`
              : "Enviaremos un código a tu correo"
        }
        showBack
        onBack={backToMethods}
      >
        <form onSubmit={onFactorSubmit} noValidate>
          {method === "email" && !emailSent && (
            <button
              type="button"
              onClick={() => sendEmailCode(ticket)}
              disabled={sendingCode}
              className={`${primaryBtn} mb-4`}
            >
              {sendingCode ? "Enviando…" : "Enviar código"}
            </button>
          )}

          <Field label="Código de 6 dígitos">
            <input
              className={`${inputClass} text-center text-ate-lg tracking-[0.4em] font-bold`}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              autoFocus
            />
          </Field>
          {error && <p className="text-ate-sm text-ate-red mb-4">{error}</p>}
          <button className={primaryBtn} disabled={loading || code.length !== 6}>
            {loading ? "Verificando…" : "Entrar"}
          </button>

          {method === "email" && emailSent && (
            <button
              type="button"
              onClick={() => sendEmailCode(ticket)}
              disabled={sendingCode || resendIn > 0}
              className="w-full mt-3 bg-transparent border-none text-ate-sm text-ate-text-secondary cursor-pointer disabled:opacity-50"
            >
              {resendIn > 0 ? `Reenviar código en ${resendIn}s` : "Reenviar código"}
            </button>
          )}

          {methods.length > 1 && (
            <button
              type="button"
              className="w-full mt-3 bg-transparent border-none text-ate-sm text-ate-text-secondary cursor-pointer"
              onClick={backToMethods}
            >
              Elegir otro método
            </button>
          )}

          <button
            type="button"
            className="w-full mt-3 bg-transparent border-none text-ate-sm text-ate-text-secondary cursor-pointer"
            onClick={backToMethods}
          >
            Volver a los métodos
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
