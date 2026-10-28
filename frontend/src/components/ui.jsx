import { useState } from "react";
import { ChevronLeft, Eye, EyeOff } from "lucide-react";
import { APP_NAME } from "../config.js";
import { useBack } from "../hooks/useBack.js";
import Logo from "./layout/Logo.jsx";

export const AuthShell = ({ children, title, subtitle, showBack, onBack }) => {
  const goBack = useBack();
  const handleBack = onBack || goBack;

  return (
    <main className="min-h-screen bg-ate-bg-page flex flex-col px-5 pt-6 pb-10 animate-fade-slide-up">
      <header className="flex items-center gap-3 mb-6">
        {showBack && (
          <button
            type="button"
            onClick={handleBack}
            aria-label="Regresar"
            className="ue-touch-target grid place-items-center rounded-full bg-ate-bg-card border border-ate-border text-ate-text-primary"
          >
            <ChevronLeft size={24} />
          </button>
        )}
        <div className="flex items-center gap-2 text-ate-black">
          <Logo size="lg" />
          <span className="font-bold tracking-tight text-ate-md">{APP_NAME}</span>
        </div>
      </header>
      <div className="mb-6">
        <h1 className="text-ate-2xl font-bold text-ate-text-primary leading-tight">{title}</h1>
        {subtitle && <p className="text-ate-sm text-ate-text-secondary mt-1.5">{subtitle}</p>}
      </div>
      {children}
    </main>
  );
};

export const Field = ({ label, error, children }) => (
  <label className="block mb-4">
    {label && <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">{label}</span>}
    {children}
    {error && <span className="block text-ate-xs text-ate-red mt-1">{error}</span>}
  </label>
);

export const PasswordField = ({
  label,
  value,
  onChange,
  placeholder = "Tu contraseña",
  autoComplete = "current-password",
  autoFocus = false,
  ...props
}) => {
  const [visible, setVisible] = useState(false);

  return (
    <Field label={label}>
      <div className="relative">
        <input
          className={`${inputClass} pr-14`}
          type={visible ? "text" : "password"}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 grid w-12 place-items-center text-ate-text-hint"
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </Field>
  );
};

export const inputClass =
  "w-full h-12 px-4 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-base text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong focus:ring-2 focus:ring-ate-border-strong/20";

export const primaryBtn =
  "ue-touch-target w-full rounded-ate-lg bg-ate-ink text-white text-ate-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed";
export const secondaryBtn =
  "ue-touch-target w-full rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold";