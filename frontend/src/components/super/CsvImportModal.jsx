import { useState } from "react";
import Dialog from "../../ui/Dialog.jsx";
import { superExternalSalesService } from "../../services/superAnalyticsService.js";

const TEMPLATE = `fecha,negocio,canal,monto,costo,descripcion,cliente,telefono,notas,referencia
2026-10-30,mi-negocio,whatsapp,250.00,150.00,Pedido por WhatsApp,Ana,3312345678,Entregar en la tarde,WA-001
`;

const downloadTemplate = () => {
  const blob = new Blob([TEMPLATE], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "plantilla-ventas-externas.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const CsvImportModal = ({ open, onClose, onImported }) => {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const reset = () => {
    setFile(null);
    setPreview(null);
    setError("");
  };

  const close = () => {
    reset();
    onClose?.();
  };

  const review = async () => {
    if (!file) return setError("Selecciona un archivo CSV");
    setBusy(true);
    setError("");
    try {
      const result = await superExternalSalesService.importPreview(file);
      setPreview(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const result = await superExternalSalesService.importCsv(file);
      onImported?.(result);
      close();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const hasErrors = (preview?.errors?.length || 0) > 0;

  return (
    <Dialog open={open} onClose={close} label="Importar ventas externas" panelClassName="p-5">
      <div className="flex flex-col gap-3">
        <div>
          <h2 className="text-ate-base font-bold text-ate-text-primary m-0">Importar ventas externas</h2>
          <p className="text-ate-2xs text-ate-text-secondary m-0 mt-1">
            Sube un CSV con ventas de WhatsApp u otros canales. Primero se revisa y luego se confirma.
          </p>
        </div>

        <button
          type="button"
          onClick={downloadTemplate}
          className="self-start text-ate-2xs font-semibold text-ate-text-link underline"
        >
          Descargar plantilla CSV
        </button>

        <label className="block text-ate-xs font-semibold text-ate-text-secondary" htmlFor="external-csv">
          Archivo CSV
        </label>
        <input
          id="external-csv"
          type="file"
          accept=".csv,text/csv"
          onChange={(event) => {
            setFile(event.target.files?.[0] || null);
            setPreview(null);
            setError("");
          }}
          className="block w-full text-ate-xs text-ate-text-secondary file:mr-3 file:rounded-ate-lg file:border-0 file:bg-ate-bg-badge file:px-3 file:py-2 file:text-ate-xs file:font-semibold file:text-ate-text-primary"
        />

        {preview && (
          <div className="rounded-ate-lg border border-ate-border p-3">
            <p className="text-ate-xs text-ate-text-secondary m-0">
              <strong>{preview.total}</strong> filas · <strong>{preview.valid}</strong> válidas ·{" "}
              <strong className={hasErrors ? "text-ate-red" : "text-ate-green"}>
                {preview.errors?.length || 0}
              </strong>{" "}
              con errores
            </p>
            {hasErrors && (
              <ul className="list-none p-0 m-0 mt-2 max-h-40 overflow-y-auto divide-y divide-ate-border">
                {preview.errors.slice(0, 50).map((item) => (
                  <li key={`${item.row}-${item.message}`} className="py-1.5 text-ate-2xs">
                    <span className="font-semibold text-ate-red">Fila {item.row}:</span>{" "}
                    <span className="text-ate-text-secondary">{item.message}</span>
                  </li>
                ))}
              </ul>
            )}
            {hasErrors && (
              <p className="text-ate-2xs text-ate-amber m-0 mt-2">
                Corrige las filas con error y vuelve a subir el archivo. La importación es todo o nada.
              </p>
            )}
          </div>
        )}

        {error && <p className="text-ate-xs text-ate-red m-0">{error}</p>}

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={close}
            className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold"
          >
            Cancelar
          </button>
          {preview && !hasErrors ? (
            <button
              type="button"
              onClick={confirm}
              disabled={busy}
              className="flex-1 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-semibold disabled:opacity-50"
            >
              {busy ? "Importando…" : `Importar ${preview.valid}`}
            </button>
          ) : (
            <button
              type="button"
              onClick={review}
              disabled={busy || !file}
              className="flex-1 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-semibold disabled:opacity-50"
            >
              {busy ? "Revisando…" : "Revisar archivo"}
            </button>
          )}
        </div>
      </div>
    </Dialog>
  );
};

export { CsvImportModal };
export default CsvImportModal;
