import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck, ShieldAlert, QrCode, KeyRound } from "lucide-react";
import { totpService } from "../../services/superUserService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import TotpPromptModal from "../../components/super/TotpPromptModal.jsx";

const TotpPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [setupData, setSetupData] = useState(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [showDisable, setShowDisable] = useState(false);

  const { data: status } = useQuery({
    queryKey: ["totp", "status"],
    queryFn: () => totpService.status(),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["totp", "status"] });

  const generate = async () => {
    setLoading(true);
    try {
      const data = await totpService.setup();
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
      await totpService.verify(code);
      push("TOTP activado", "success");
      setSetupData(null);
      setCode("");
      refresh();
    } catch (err) {
      push(err.message, "error");
    }
  };

  return (
    <div className="pb-10">
      <p className="text-ate-xs text-ate-text-secondary mt-0 mb-4">
        El TOTP se pedirá al iniciar sesión como super admin. La clave de acceso al panel se
        configura en el archivo <span className="font-mono">.env</span> del servidor.
      </p>

      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <div className="flex items-center gap-3">
          <span
            className={`grid place-items-center w-10 h-10 shrink-0 rounded-full ${
              status?.enabled ? "bg-ate-green/10" : "bg-ate-amber-bg"
            }`}
          >
            {status?.enabled ? (
              <ShieldCheck size={18} className="text-ate-green" />
            ) : (
              <ShieldAlert size={18} className="text-ate-amber" />
            )}
          </span>
          <div className="flex-1">
            <span className="block text-ate-sm font-semibold text-ate-text-primary">
              {status?.enabled ? "TOTP activo" : "TOTP sin configurar"}
            </span>
            <span className="block text-ate-2xs text-ate-text-hint">
              {status?.enabled
                ? "Se pedirá el código al iniciar sesión."
                : "Sin TOTP tu inicio de sesión no tendrá segundo factor."}
            </span>
          </div>
          {status?.enabled && (
            <button
              type="button"
              onClick={() => setShowDisable(true)}
              className="rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-red text-ate-2xs font-semibold px-3 ue-touch-target"
            >
              Desactivar
            </button>
          )}
        </div>
      </div>

      {!status?.enabled && !setupData && (
        <button
          type="button"
          onClick={generate}
          disabled={loading}
          className="w-full ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <QrCode size={18} /> {loading ? "Generando…" : "Generar código QR"}
        </button>
      )}

      {setupData && (
        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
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
             decoding="async" />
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
        </section>
      )}

      {showDisable && (
        <TotpPromptModal
          title="Desactivar TOTP"
          description="Las acciones sensibles quedarán bloqueadas hasta que lo configures de nuevo."
          onClose={() => setShowDisable(false)}
          onConfirm={async (totp) => {
            await totpService.disable(totp);
            push("TOTP desactivado", "success");
            refresh();
          }}
        />
      )}
    </div>
  );
};

export default TotpPage;
