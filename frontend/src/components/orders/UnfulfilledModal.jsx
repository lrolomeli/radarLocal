import { useState } from "react";
import { useToast } from "../../contexts/ToastContext.jsx";

const UnfulfilledModal = ({ order, onSubmit, onClose }) => {
  const { push } = useToast();
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    try {
      await onSubmit(reason.trim());
      onClose();
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[700] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Marcar como no surtido"
        className="relative w-full max-w-[480px] bg-ate-bg-card rounded-t-ate-lg p-5 flex flex-col gap-3"
      >
        <h2 className="text-ate-base font-bold text-ate-text-primary m-0">Marcar como no surtido</h2>
        <p className="text-ate-xs text-ate-text-secondary m-0">
          El cliente verá en su pedido {order?.order_number} que el negocio no pudo surtir la
          mercancía.
        </p>
        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Motivo (opcional)
          </span>
          <textarea
            className="w-full h-20 px-3 py-2 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong resize-none"
            placeholder="Ej. se acabó la fruta, ya cerramos…"
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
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
            disabled={saving}
            className="flex-1 ue-touch-target rounded-ate-lg bg-ate-red text-white text-ate-sm font-semibold disabled:opacity-50"
          >
            {saving ? "Guardando…" : "No surtido"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default UnfulfilledModal;
