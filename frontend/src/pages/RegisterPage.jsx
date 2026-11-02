import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useCart } from "../contexts/CartContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { apiClient } from "../services/apiClient.js";
import { readFrom } from "../utils/authRedirect.js";
import { usePageMeta } from "../hooks/usePageMeta.js";
import terms from "../content/legal/terms.js";
import { AuthShell, Field, PasswordField, inputClass, primaryBtn, secondaryBtn } from "../components/ui.jsx";

const STEPS = ["Teléfono", "Verifica", "Tus datos", "Contraseña"];
const SINGLE_SCREEN = true;

const RegisterPage = () => {
  usePageMeta({
    title: "Crear cuenta",
    description: "Crea tu cuenta en Aytencargo y pide a los negocios de tu colonia.",
  });
  const { login } = useAuth();
  const { items } = useCart();
  const { push } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = readFrom(location, items.length ? "/carrito" : "/");
  const [step, setStep] = useState(0);

  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [phoneToken, setPhoneToken] = useState("");
  const [codeSent, setCodeSent] = useState(false);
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
      setCooldown((current) => {
        if (current <= 1) clearInterval(timerRef.current);
        return current - 1;
      });
    }, 1000);
  };

  const handlePhoneChange = (value) => {
    const digits = value.replace(/\D/g, "").slice(0, 10);
    if (digits !== phone) {
      setPhoneToken("");
      setCode("");
      setCodeSent(false);
      setError("");
    }
    setPhone(digits);
  };

  const sendCode = async () => {
    setError("");
    setLoading(true);
    try {
      const { exists } = await apiClient.post("/auth/check-phone", { phone });
      if (exists) {
        setError("Este número ya está registrado. Inicia sesión.");
        return false;
      }
      const { dev_mode } = await apiClient.post("/phone/send-code", { phone });
      setDevMode(Boolean(dev_mode));
      setCodeSent(true);
      push("Te enviamos un código por SMS", "success");
      startCooldown();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setLoading(false);
    }
  };

  const step1SendCode = async (event) => {
    event?.preventDefault();
    const ok = await sendCode();
    if (ok) setStep(1);
  };

  const resend = async () => {
    try {
      const { dev_mode } = await apiClient.post("/phone/send-code", { phone });
      setDevMode(Boolean(dev_mode));
      setCodeSent(true);
      push("Código reenviado", "success");
      startCooldown();
    } catch (err) {
      setError(err.message);
    }
  };

  const verifyPhone = async () => {
    const { token } = await apiClient.post("/phone/verify-code", { phone, code });
    setPhoneToken(token);
    return token;
  };

  const step2Verify = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await verifyPhone();
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const validateDetails = () => {
    if (!firstName.trim()) {
      setError("Escribe tu nombre");
      return false;
    }
    if (!lastName.trim()) {
      setError("Escribe tus apellidos");
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Correo inválido");
      return false;
    }
    if (password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres");
      return false;
    }
    return true;
  };

  const step3Next = (event) => {
    event.preventDefault();
    setError("");
    if (!firstName.trim()) return setError("Escribe tu nombre");
    if (!lastName.trim()) return setError("Escribe tus apellidos");
    setStep(3);
  };

  const createAccount = async (token) => {
    const data = await apiClient.post("/auth/register", {
      phone,
      phone_token: token,
      first_name: firstName,
      last_name: lastName,
      email,
      password,
      terms_accepted: true,
      terms_version: terms.version,
    });
    login(data.token, data);
    if (data.welcome_coupon) {
      push(
        `Te regalamos un cupón de bienvenida: ${data.welcome_coupon.code}`,
        "success",
        6000
      );
    }
    navigate(from, { replace: true });
  };

  const step4Submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!validateDetails()) return;
    setLoading(true);
    try {
      await createAccount(phoneToken);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const submitSingle = async (event) => {
    event.preventDefault();
    setError("");
    if (phone.length !== 10) {
      setError("Escribe tu teléfono a 10 dígitos");
      return;
    }
    if (!codeSent) {
      setError("Primero envía el código de verificación");
      return;
    }
    if (code.length < 5) {
      setError("Escribe el código de verificación");
      return;
    }
    if (!validateDetails()) return;
    setLoading(true);
    try {
      const token = phoneToken || (await verifyPhone());
      await createAccount(token);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const loginLink = (
    <p className="text-center text-ate-sm text-ate-text-secondary mt-6">
      ¿Ya tienes cuenta?{" "}
      <Link to="/auth/login" state={{ from }} className="text-ate-text-link font-semibold">
        Inicia sesión
      </Link>
    </p>
  );

  const renderSingleScreen = () => (
    <form onSubmit={submitSingle} noValidate>
      <Field label="Número de teléfono a 10 dígitos">
        <input
          className={inputClass}
          type="tel"
          inputMode="numeric"
          placeholder="Ej. 3312345678"
          value={phone}
          onChange={(event) => handlePhoneChange(event.target.value)}
          autoFocus
        />
      </Field>
      <button
        type="button"
        onClick={sendCode}
        disabled={loading || phone.length !== 10 || (codeSent && cooldown > 0)}
        className={`${secondaryBtn} mb-4`}
      >
        {codeSent
          ? cooldown > 0
            ? `Reenviar en ${cooldown}s`
            : "Reenviar código"
          : loading
            ? "Enviando…"
            : "Enviar código"}
      </button>

      <Field label="Código de verificación">
        <input
          className={inputClass}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="5 dígitos"
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 5))}
          disabled={!codeSent}
        />
      </Field>
      {devMode && codeSent && (
        <p className="text-ate-xs text-ate-text-hint -mt-2 mb-4">
          En desarrollo usa <strong className="text-ate-text-primary">12345</strong>.
        </p>
      )}

      <Field label="Nombre(s)">
        <input
          className={inputClass}
          type="text"
          value={firstName}
          onChange={(event) => setFirstName(event.target.value)}
        />
      </Field>
      <Field label="Apellidos">
        <input
          className={inputClass}
          type="text"
          value={lastName}
          onChange={(event) => setLastName(event.target.value)}
        />
      </Field>
      <Field label="Correo electrónico">
        <input
          className={inputClass}
          type="email"
          autoCapitalize="none"
          placeholder="tucorreo@ejemplo.mx"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </Field>
      <PasswordField
        label="Contraseña (mínimo 6 caracteres)"
        placeholder="••••••"
        autoComplete="new-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />

      {error && <p className="text-ate-sm text-ate-red mb-4">{error}</p>}
      <button className={primaryBtn} disabled={loading || !codeSent}>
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
      {loginLink}
    </form>
  );

  const renderStepFlow = () => (
    <>
      <ol className="flex items-center gap-1.5 mb-6" aria-label="Progreso">
        {STEPS.map((label, index) => (
          <li key={label} className="flex items-center gap-1.5 flex-1 last:flex-none">
            <span
              className={`h-2 flex-1 last:w-2 rounded-full transition-colors ${index < step ? "bg-ate-green" : index === step ? "bg-ate-black" : "bg-ate-border"}`}
              aria-current={index === step ? "step" : undefined}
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
              onChange={(event) => handlePhoneChange(event.target.value)}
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
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 5))}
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
            <input className={inputClass} type="text" value={firstName} onChange={(event) => setFirstName(event.target.value)} autoFocus />
          </Field>
          <Field label="Apellidos">
            <input className={inputClass} type="text" value={lastName} onChange={(event) => setLastName(event.target.value)} />
          </Field>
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
              onChange={(event) => setEmail(event.target.value)}
              autoFocus
            />
          </Field>
          <PasswordField
            label="Contraseña (mínimo 6 caracteres)"
            placeholder="••••••"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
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

      {step === 0 && loginLink}
    </>
  );

  return (
    <AuthShell
      title="Crea tu cuenta"
      subtitle="Únete a Aytencargo"
      showBack={SINGLE_SCREEN || step === 0}
    >
      {SINGLE_SCREEN ? renderSingleScreen() : renderStepFlow()}
    </AuthShell>
  );
};

export default RegisterPage;
