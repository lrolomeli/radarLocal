import { useState } from "react";
import { AlertTriangle, Camera, MessageCircle, X } from "lucide-react";
import { driverService } from "../../services/driverService.js";

const FraudReportModal = ({ open, order, office, onClose, onDone }) => {
  const [reason, setReason] = useState("");
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!open || !order) return null;

  const whatsappDigits = String(order.client_phone || "").replace(/\D/g, "");

  const close = () => {
    if (busy) return;
    setReason("");
    setFiles([]);
    setError("");
    onClose();
  };

  const pickFiles = (event) => {
    const selected = Array.from(event.target.files || []).slice(0, 5);
    setFiles(selected);
  };

  const submit = async () => {
    if (reason.trim().length < 5) {
      setError("Describe lo sucedido (mínimo 5 caracteres).");
      return;
    }
    if (!files.length) {
      setError("Adjunta al menos una captura de la conversación.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await driverService.reportFraud(order.id, { reason: reason.trim(), files });
      setReason("");
      setFiles([]);
      onDone?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[700] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={close} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Reportar pedido fraudulento"
        className="relative w-full max-w-[480px] bg-ate-bg-card rounded-t-ate-lg p-5 pb-8 animate-fade-slide-up"
      >
        <div className="flex items-start gap-2">
          <AlertTriangle size={18} className="text-ate-red shrink-0 mt-0.5" />
          <div className="flex-1">
            <h2 className="text-ate-base font-bold text-ate-text-primary m-0">
              Reportar pedido fraudulento
            </h2>
            <p className="text-ate-2xs text-ate-text-hint mt-1 mb-0">
              Primero intenta contactar al cliente por WhatsApp. Adjunta capturas de la conversación
              y describe lo sucedido. El producto deberá entregarse en las oficinas de Aytencargo.
            </p>
            {(office?.address || office?.latitude) && (
              <p className="text-ate-2xs text-ate-text-secondary mt-1 mb-0">
                Oficina:{" "}
                {office.latitude != null && office.longitude != null ? (
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${office.latitude},${office.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-ate-text-link font-semibold no-underline"
                  >
                    {office.address || "Ver ubicación en el mapa"}
                  </a>
                ) : (
                  office.address
                )}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Cerrar"
            className="grid place-items-center w-8 h-8 rounded-full bg-ate-bg-badge text-ate-text-secondary"
          >
            <X size={16} />
          </button>
        </div>

        {whatsappDigits && (
          <a
            href={`https://wa.me/52${whatsappDigits}`}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 rounded-ate-lg border border-ate-green/40 bg-ate-green/10 px-3 py-2 text-ate-xs font-semibold text-ate-green no-underline"
          >
            <MessageCircle size={14} /> Contactar por WhatsApp
          </a>
        )}

        <label className="block mt-3">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            ¿Qué sucedió?
          </span>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="Describe el problema con el pedido o el cliente"
            className="w-full px-3 py-2 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary focus:outline-none focus:border-ate-border-strong"
          />
        </label>

        <label className="mt-3 flex items-center justify-center gap-2 rounded-ate-lg border border-dashed border-ate-border bg-ate-bg-badge px-3 py-3 text-ate-xs font-semibold text-ate-text-secondary cursor-pointer">
          <Camera size={15} />
          {files.length ? `${files.length} captura(s) seleccionada(s)` : "Adjuntar capturas"}
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={pickFiles}
            className="hidden"
          />
        </label>
        {files.length > 0 && (
          <ul className="list-none p-0 mt-2 mb-0 space-y-0.5">
            {files.map((file) => (
              <li key={file.name} className="text-ate-2xs text-ate-text-hint truncate">
                {file.name}
              </li>
            ))}
          </ul>
        )}

        {error && <p className="text-ate-xs text-ate-red mt-3 mb-0">{error}</p>}

        <div className="flex gap-2 mt-4">
          <button
            type="button"
            onClick={close}
            disabled={busy}
            className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={busy}
            className="flex-1 ue-touch-target rounded-ate-lg bg-ate-red text-white text-ate-sm font-bold disabled:opacity-50"
          >
            {busy ? "Enviando…" : "Reportar"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default FraudReportModal;
