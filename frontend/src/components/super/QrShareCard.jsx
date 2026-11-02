import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Copy, Download, QrCode } from "lucide-react";
import Dialog from "../../ui/Dialog.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";

const QrShareCard = ({ open, onClose }) => {
  const { push } = useToast();
  const [dataUrl, setDataUrl] = useState("");
  const url = `${window.location.origin}/cuenta/negocios/nuevo?src=qr`;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    QRCode.toDataURL(url, { margin: 1, width: 360 })
      .then((value) => {
        if (!cancelled) setDataUrl(value);
      })
      .catch(() => {
        if (!cancelled) setDataUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [open, url]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      push("Link copiado", "success");
    } catch {
      push("No se pudo copiar el link", "error");
    }
  };

  const download = () => {
    if (!dataUrl) return;
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = "alta-negocio-aytencargo.png";
    link.click();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      label="Compartir alta de negocio"
      zIndex={720}
      panelClassName="p-5"
    >
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ate-bg-badge text-ate-text-primary">
          <QrCode size={18} />
        </span>
        <div className="min-w-0">
          <h2 className="m-0 text-ate-md font-bold text-ate-text-primary">
            Compartir alta de negocio
          </h2>
          <p className="m-0 mt-1 text-ate-xs text-ate-text-secondary">
            Este QR lleva al formulario de alta. Si la persona no tiene sesión, la app la
            lleva a registrarse y después regresa al formulario.
          </p>
        </div>
      </div>

      <div className="mt-4 grid place-items-center rounded-ate-lg border border-ate-border bg-white p-4">
        {dataUrl ? (
          <img
            src={dataUrl}
            alt="Código QR para registrar un negocio"
            className="h-56 w-56"
          />
        ) : (
          <div className="h-56 w-56 animate-skeleton-pulse rounded-ate-lg bg-ate-bg-badge" />
        )}
      </div>

      <p className="mt-3 break-all rounded-ate-lg bg-ate-bg-input p-2 text-ate-2xs text-ate-text-hint">
        {url}
      </p>

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={copy}
          className="flex-1 ue-touch-target inline-flex items-center justify-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-card px-3 py-2 text-ate-sm font-semibold text-ate-text-primary"
        >
          <Copy size={15} /> Copiar link
        </button>
        <button
          type="button"
          onClick={download}
          disabled={!dataUrl}
          className="flex-1 ue-touch-target inline-flex items-center justify-center gap-1.5 rounded-ate-lg bg-ate-ink px-3 py-2 text-ate-sm font-semibold text-white disabled:opacity-40"
        >
          <Download size={15} /> Descargar QR
        </button>
      </div>
    </Dialog>
  );
};

export default QrShareCard;
