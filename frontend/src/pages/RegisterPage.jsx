import { useState, useEffect, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { apiClient } from "../services/apiClient.js";
import { AuthShell, Field, inputClass, primaryBtn, secondaryBtn } from "../components/ui.jsx";

const STEPS = ["Teléfono", "Verifica", "Tus datos", "Contraseña"];

const RegisterPage = () => {
  const { login } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);

  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [phoneToken, setPhoneToken] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [devMode, setDevMode] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => clearInterval(timerRef.current), []);

  const startCooldown = () => {
    setCooldown(30);
    timerRef.current = setInterval(() => {
      setCooldown((c) => {
        if (c <= 1) clearInterval(timerRef.current);
        return c - 1;
      });
    }, 1000);
  };

  const step1SendCode = async (e) => {
    e?.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { exists } = await apiClient.post("/auth/check-phone", { phone });
      if (exists) {
        setError("Este número ya está registrado. Inicia sesión.");
        setLoading(false);
        return;
      }
      const { dev_mode } = await apiClient.post("/phone/send-code", { phone });
      setDevMode(Boolean(dev_mode));
      push("Te enviamos un código por SMS", "success");
      setStep(1);
      startCooldown();
    } catch (err) {
      setError(err.message);
      setStep(1);
      startCooldown();
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    try {
      const { dev_mode } = await apiClient.post("/phone/send-code", { phone });
      setDevMode(Boolean(dev_mode));
      push("Código reenviado", "success");
      startCooldown();
    } catch (err) {
      setError(err.message);
    }
  };

  const step2Verify = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { token } = await apiClient.post("/phone/verify-code", { phone, code });
      setPhoneToken(token);
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const step3Next = (e) => {
    e.preventDefault();
    setError("");
    if (!firstName.trim()) return setError("Escribe tu nombre");
    if (!lastName.trim()) return setError("Escribe tus apellidos");
    setStep(3);
  };

  const step4Submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Correo inválido");
    if (password.length < 6) return setError("La contraseña debe tener al menos 6 caracteres");
    setLoading(true);
    try {
      const data = await apiClient.post("/auth/register", {
        phone,
        phone_token: phoneToken,
        first_name: firstName,
        last_name: lastName,
        email,
        password,
        terms_accepted: true,
      });
      login(data.token, data);
      if (data.welcome_coupon) {
        push(
          `Te regalamos un cupón de bienvenida: ${data.welcome_coupon.code}`,
          "success",
          6000
        );
      }
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Crea tu cuenta" subtitle="Únete a Aytencargo" backTo={step ? undefined : "/"}>
      <ol className="flex items-center gap-1.5 mb-6" aria-label="Progreso">
        {STEPS.map((label, i) => (
          <li key={label} className="flex items-center gap-1.5 flex-1 last:flex-none">
            <span
              className={`h-2 flex-1 last:w-2 rounded-full transition-colors ${i < step ? "bg-ate-green" : i === step ? "bg-ate-black" : "bg-ate-border"}`}
              aria-current={i === step ? "step" : undefined}
            />
            <span className="text-ate-2xs text-ate-text-hint hidden first:inline" aria-hidden>{label}</span>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <form onSubmit={step1SendCode} noValidate>
          <Field label="Número de teléfono a 10 dígitos">
            <input
              className={inputClass}
              type="tel"
              inputMode="numeric"
              placeholder="Ej. 3312345678"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              autoFocus
            />
          </Field>
          {error && <p className="text-ate-sm text-ate-red mb-4">{error}</p>}
          <button className={primaryBtn} disabled={loading || phone.length !== 10}>
            {loading ? "Enviando…" : "Continuar"}
          </button>
        </form>
      )}

      {step === 1 && (
        <form onSubmit={step2Verify} noValidate>
          <p className="text-ate-sm text-ate-text-secondary mb-4">
            Enviamos un código SMS a <strong className="text-ate-text-primary">{phone}</strong>.
            {devMode && (
              <>
                {" "}En desarrollo usa <strong className="text-ate-text-primary">12345</strong>.
              </>
            )}
          </p>
          <Field label="Código de verificación">
            <input
              className={inputClass}
              type="text"
              inputMode="numeric"
              placeholder="5 dígitos"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 5))}
              autoFocus
            />
          </Field>
          {error && <p className="text-ate-sm text-ate-red mb-4">{error}</p>}
          <button className={primaryBtn} disabled={loading || code.length < 5}>
            {loading ? "Verificando…" : "Verificar código"}
          </button>
          <button
            type="button"
            className={`${secondaryBtn} mt-3`}
            onClick={resend}
            disabled={cooldown > 0}
          >
            {cooldown > 0 ? `Reenviar en ${cooldown}s` : "Reenviar código"}
          </button>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={step3Next} noValidate>
          <Field label="Nombre(s)">
            <input className={inputClass} type="text" value={firstName} onChange={(e) => setFirstName(e.target.value)} autoFocus />
          </Field>
          <Field label="Apellidos">
            <input className={inputClass} type="text" value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </Field>
          {email && (
            <p className="text-ate-xs text-ate-text-hint mb-4">
              Un paso más: ahora tu correo y contraseña.
            </p>
          )}
          {error && <p className="text-ate-sm text-ate-red mb-4">{error}</p>}
          <button className={primaryBtn}>Continuar</button>
        </form>
      )}

      {step === 3 && (
        <form onSubmit={step4Submit} noValidate>
          <Field label="Correo electrónico">
            <input
              className={inputClass}
              type="email"
              autoCapitalize="none"
              placeholder="tucorreo@ejemplo.mx"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
            />
          </Field>
          <Field label="Contraseña (mínimo 6 caracteres)">
            <input
              className={inputClass}
              type="password"
              placeholder="••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          {error && <p className="text-ate-sm text-ate-red mb-4">{error}</p>}
          <button className={primaryBtn} disabled={loading}>
            {loading ? "Creando cuenta…" : "Crear cuenta"}
          </button>
          <p className="text-ate-xs text-ate-text-secondary mt-4 text-center">
            Al crear tu cuenta aceptas los{" "}
            <a
              href="/terminos"
              target="_blank"
              rel="noopener noreferrer"
              className="text-ate-text-link font-semibold"
            >
              Términos y Condiciones
            </a>{" "}
            y el{" "}
            <a
              href="/aviso-de-privacidad"
              target="_blank"
              rel="noopener noreferrer"
              className="text-ate-text-link font-semibold"
            >
              Aviso de Privacidad
            </a>
            .
          </p>
        </form>
      )}

      {step === 0 && (
        <p className="text-center text-ate-sm text-ate-text-secondary mt-6">
          ¿Ya tienes cuenta?{" "}
          <Link to="/auth/login" className="text-ate-text-link font-semibold">
            Inicia sesión
          </Link>
        </p>
      )}
    </AuthShell>
  );
};

export default RegisterPage;