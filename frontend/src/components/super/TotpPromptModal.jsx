import { useRef, useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import Dialog from "../../ui/Dialog.jsx";

const TotpPromptModal = ({ title = "Confirma con TOTP", description, onConfirm, onClose }) => {
  const inputRef = useRef(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!/^\d{6}$/.test(code)) {
      setError("El código tiene 6 dígitos");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onConfirm(code);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={onClose} label={title} zIndex={700} panelClassName="p-5" initialFocusRef={inputRef}>
        <div className="flex items-start gap-3 mb-4">
          <span className="grid place-items-center w-9 h-9 shrink-0 rounded-full bg-ate-amber-bg">
            <ShieldCheck size={18} className="text-ate-amber" />
          </span>
          <div className="flex-1">
            <h2 className="text-ate-md font-bold text-ate-text-primary m-0">{title}</h2>
            {description && (
              <p className="text-ate-2xs text-ate-text-hint m-0 mt-0.5">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="text-ate-text-hint bg-transparent border-none cursor-pointer p-1"
          >
            <X size={16} />
          </button>
        </div>

        <label className="block mb-4">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Código de tu app de autenticación
          </span>
          <input
            ref={inputRef}
            inputMode="numeric"
            maxLength={6}
            placeholder="000000"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            className="w-full h-12 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-lg tracking-[0.4em] text-center font-bold text-ate-text-primary focus:outline-none focus:border-ate-border-strong"
          />
        </label>

        {error && <p className="text-ate-xs text-ate-red m-0 mb-3">{error}</p>}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={busy || code.length !== 6}
            className="flex-1 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-semibold disabled:opacity-50"
          >
            {busy ? "Verificando…" : "Confirmar"}
          </button>
        </div>
    </Dialog>
  );
};

export default TotpPromptModal;
