import { MessageCircle, Share2 } from "lucide-react";
import { useToast } from "../../contexts/ToastContext.jsx";

const ShareButton = ({ title, text, url, compact = false }) => {
  const { push } = useToast();
  const targetUrl = url || (typeof window !== "undefined" ? window.location.href : "");
  const message = [text, targetUrl].filter(Boolean).join(" ");
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(message)}`;

  const share = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url: targetUrl });
        return;
      } catch {
        // El usuario canceló o el navegador no completó el share.
      }
    }
    try {
      if (!navigator.clipboard) throw new Error("clipboard_unavailable");
      await navigator.clipboard.writeText(targetUrl);
      push("Enlace copiado", "success");
    } catch {
      window.prompt("Copia el enlace", targetUrl);
    }
  };

  if (compact) {
    return (
      <span className="inline-flex items-center gap-1">
        <button
          type="button"
          onClick={share}
          aria-label="Compartir"
          className="grid place-items-center w-9 h-9 rounded-ate-lg border border-ate-border bg-ate-bg-page text-ate-text-secondary"
        >
          <Share2 size={14} />
        </button>
        <a
          href={whatsapp}
          target="_blank"
          rel="noreferrer"
          aria-label="Compartir por WhatsApp"
          className="grid place-items-center w-9 h-9 rounded-ate-lg border border-ate-border bg-ate-bg-page text-ate-green no-underline"
        >
          <MessageCircle size={14} />
        </a>
      </span>
    );
  }

  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={share}
        className="inline-flex items-center gap-1.5 rounded-ate-lg border border-ate-border bg-ate-bg-page px-3 py-2 text-ate-2xs font-bold text-ate-text-primary"
      >
        <Share2 size={14} /> Compartir
      </button>
      <a
        href={whatsapp}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 rounded-ate-lg bg-ate-green px-3 py-2 text-ate-2xs font-bold text-white no-underline"
      >
        <MessageCircle size={14} /> WhatsApp
      </a>
    </div>
  );
};

export default ShareButton;
