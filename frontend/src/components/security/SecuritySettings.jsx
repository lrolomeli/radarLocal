import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ShieldCheck,
  ShieldAlert,
  QrCode,
  KeyRound,
  Lock,
  Mail,
  MailCheck,
} from "lucide-react";
import { securityService } from "../../services/securityService.js";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";
import CodePromptModal from "./CodePromptModal.jsx";
import ChangePasswordModal from "./ChangePasswordModal.jsx";

const intro =
  "Cambia tu contraseña y, si quieres, activa un segundo factor para tu inicio de sesión.";

const cardClass = "rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4";

const SecuritySettings = () => {
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();
  const { push } = useToast();
  const [setupData, setSetupData] = useState(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [showTotpDisable, setShowTotpDisable] = useState(false);
  const [showEmailDisable, setShowEmailDisable] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const { data: status } = useQuery({
    queryKey: ["security", "status"],
    queryFn: () => securityService.status(),
  });

  const totpEnabled = Boolean(status?.totp?.enabled);
  const emailEnabled = Boolean(status?.email?.enabled);
  const emailVerified = Boolean(status?.email?.verified);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["security", "status"] });
    await refreshUser();
  };

  const generate = async () => {
    setLoading(true);
    try {
      const data = await securityService.totpSetup();
      setSetupData(data);
      setCode("");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  const confirm = async () => {
    try {
      await securityService.totpVerify(code);
      push("TOTP activado", "success");
      setSetupData(null);
      setCode("");
      await refresh();
    } catch (err) {
      push(err.message, "error");
    }
  };

  const enableEmail = async () => {
    setLoading(true);
    try {
      await securityService.enableEmail();
      push("Código por email activado", "success");
      await refresh();
    } catch (err) {
      push(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  const requestEmailDisableCode = async () => {
    setSendingEmail(true);
    try {
      const result = await securityService.sendEmailDisableCode();
      setShowEmailDisable(true);
      if (result?.dev_code) push(`Código de desarrollo: ${result.dev_code}`, "info", 8000);
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSendingEmail(false);
    }
  };

  const resendVerification = async () => {
    try {
      await securityService.resendVerificationEmail();
      push("Correo de verificación enviado", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  return (
    <div className="pb-10 lg:grid lg:grid-cols-2 lg:gap-4 lg:items-start">
      <p className="text-ate-xs text-ate-text-secondary mt-0 mb-4 lg:col-span-2">{intro}</p>

      <section className={cardClass}>
        <div className="flex items-center gap-3">
          <span
            className={`grid place-items-center w-10 h-10 shrink-0 rounded-full ${
              totpEnabled ? "bg-ate-green/10" : "bg-ate-amber-bg"
            }`}
          >
            {totpEnabled ? (
              <ShieldCheck size={18} className="text-ate-green" />
            ) : (
              <ShieldAlert size={18} className="text-ate-amber" />
            )}
          </span>
          <div className="flex-1">
            <span className="block text-ate-sm font-semibold text-ate-text-primary">
              {totpEnabled ? "App de autenticación activa" : "App de autenticación"}
            </span>
            <span className="block text-ate-2xs text-ate-text-hint">
              {totpEnabled
                ? "Se pedirá el código al iniciar sesión."
                : "Google Authenticator, Authy o 1Password."}
            </span>
          </div>
          {totpEnabled && (
            <button
              type="button"
              onClick={() => setShowTotpDisable(true)}
              className="rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-red text-ate-2xs font-semibold px-3 ue-touch-target"
            >
              Desactivar
            </button>
          )}
        </div>

        {!totpEnabled && !setupData && (
          <button
            type="button"
            onClick={generate}
            disabled={loading}
            className="w-full mt-4 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <QrCode size={18} /> {loading ? "Generando…" : "Generar código QR"}
          </button>
        )}

        {setupData && (
          <div className="mt-4">
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-1">
              1. Escanea el código
            </h2>
            <p className="text-ate-2xs text-ate-text-hint m-0 mb-3">
              Usa Google Authenticator, Authy o 1Password.
            </p>
            <div className="grid place-items-center mb-3">
              <img
                src={setupData.qr}
                alt="Código QR para configurar TOTP"
                className="w-48 h-48 rounded-ate-md border border-ate-border"
                decoding="async"
              />
            </div>
            <p className="text-ate-2xs text-ate-text-hint text-center m-0 mb-4 break-all">
              Clave manual: <span className="font-mono">{setupData.secret}</span>
            </p>

            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0 mb-1">
              2. Escribe el código de 6 dígitos
            </h2>
            <div className="flex gap-2 mt-2">
              <input
                inputMode="numeric"
                maxLength={6}
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                onKeyDown={(e) => e.key === "Enter" && confirm()}
                className="flex-1 h-12 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-lg tracking-[0.3em] text-center font-bold text-ate-text-primary focus:outline-none focus:border-ate-border-strong"
              />
              <button
                type="button"
                onClick={confirm}
                disabled={code.length !== 6}
                className="shrink-0 px-5 rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <KeyRound size={14} /> Activar
              </button>
            </div>
          </div>
        )}
      </section>

      <section className={cardClass}>
        <div className="flex items-center gap-3">
          <span
            className={`grid place-items-center w-10 h-10 shrink-0 rounded-full ${
              emailEnabled ? "bg-ate-green/10" : "bg-ate-amber-bg"
            }`}
          >
            {emailEnabled ? (
              <MailCheck size={18} className="text-ate-green" />
            ) : (
              <Mail size={18} className="text-ate-amber" />
            )}
          </span>
          <div className="flex-1">
            <span className="block text-ate-sm font-semibold text-ate-text-primary">
              {emailEnabled ? "Código por email activo" : "Código por email"}
            </span>
            <span className="block text-ate-2xs text-ate-text-hint">
              {!emailVerified
                ? "Verifica tu correo para poder usar esta opción."
                : emailEnabled
                  ? `Se enviará un código a ${status?.email?.address || "tu correo"}.`
                  : "Recibe un código en tu correo al iniciar sesión."}
            </span>
          </div>
          {emailEnabled ? (
            <button
              type="button"
              onClick={requestEmailDisableCode}
              disabled={sendingEmail}
              className="shrink-0 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-red text-ate-2xs font-semibold px-3 ue-touch-target disabled:opacity-50"
            >
              {sendingEmail ? "Enviando…" : "Desactivar"}
            </button>
          ) : emailVerified ? (
            <button
              type="button"
              onClick={enableEmail}
              disabled={loading}
              className="shrink-0 rounded-ate-lg bg-ate-ink text-white text-ate-2xs font-semibold px-3 ue-touch-target disabled:opacity-50"
            >
              Activar
            </button>
          ) : (
            <button
              type="button"
              onClick={resendVerification}
              className="shrink-0 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-2xs font-semibold px-3 ue-touch-target"
            >
              Reenviar verificación
            </button>
          )}
        </div>
      </section>

      <section className={`${cardClass} lg:col-span-2`}>
        <div className="flex items-center gap-3">
          <span className="grid place-items-center w-10 h-10 shrink-0 rounded-full bg-ate-bg-badge">
            <Lock size={18} className="text-ate-text-primary" />
          </span>
          <div className="flex-1">
            <span className="block text-ate-sm font-semibold text-ate-text-primary">Contraseña</span>
            <span className="block text-ate-2xs text-ate-text-hint">
              Cámbiala cuando quieras. Te pediremos tu contraseña actual.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowPassword(true)}
            className="shrink-0 rounded-ate-lg bg-ate-ink text-white text-ate-2xs font-semibold px-3 ue-touch-target"
          >
            Cambiar
          </button>
        </div>
      </section>

      {showTotpDisable && (
        <CodePromptModal
          title="Desactivar app de autenticación"
          description="Escribe el código actual de tu app."
          onClose={() => setShowTotpDisable(false)}
          onConfirm={async (totp) => {
            await securityService.totpDisable(totp);
            push("TOTP desactivado", "success");
            await refresh();
          }}
        />
      )}

      {showEmailDisable && (
        <CodePromptModal
          title="Desactivar código por email"
          description="Enviamos un código a tu correo. Escríbelo para desactivar el factor."
          onClose={() => setShowEmailDisable(false)}
          onConfirm={async (emailCode) => {
            await securityService.disableEmail(emailCode);
            push("Código por email desactivado", "success");
            await refresh();
          }}
        />
      )}

      {showPassword && (
        <ChangePasswordModal
          onClose={() => setShowPassword(false)}
          onSubmit={async (currentPassword, newPassword) => {
            await securityService.changePassword(currentPassword, newPassword);
            push("Contraseña actualizada", "success");
          }}
        />
      )}
    </div>
  );
};

export default SecuritySettings;
