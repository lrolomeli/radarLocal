import { useEffect, useState } from "react";
import Dialog from "../ui/Dialog.jsx";
import driverTerms from "../content/legal/driverTerms.js";

const DriverTermsDialog = ({ open, loading, onClose, onAccept }) => {
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    if (open) setAccepted(false);
  }, [open]);

  return (
    <Dialog open={open} onClose={onClose} label="Términos para repartidores" panelClassName="p-5">
      <h2 className="text-ate-md font-bold text-ate-text-primary m-0 mb-2">
        Quiero ser repartidor
      </h2>
      <p className="text-ate-sm text-ate-text-secondary m-0 mb-3">
        Antes de enviar tu solicitud, revisa y acepta los términos que aplican a los
        repartidores.
      </p>
      <a
        href="/terminos-repartidor"
        target="_blank"
        rel="noopener noreferrer"
        className="text-ate-sm text-ate-text-link font-semibold"
      >
        Leer Términos para Repartidores
      </a>
      <label className="mt-4 flex items-start gap-2 text-ate-xs text-ate-text-secondary">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(event) => setAccepted(event.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0"
        />
        <span>
          Acepto los Términos para Repartidores y el{" "}
          <a
            href="/aviso-de-privacidad"
            target="_blank"
            rel="noopener noreferrer"
            className="text-ate-text-link font-semibold"
          >
            Aviso de Privacidad
          </a>
          .
        </span>
      </label>
      <div className="mt-5 flex gap-2">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={onAccept}
          disabled={!accepted || loading}
          className="flex-1 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-semibold disabled:opacity-40"
        >
          {loading ? "Enviando…" : "Enviar solicitud"}
        </button>
      </div>
      <p className="mt-3 text-ate-3xs text-ate-text-hint">
        Versión {driverTerms.version}
      </p>
    </Dialog>
  );
};

export default DriverTermsDialog;
