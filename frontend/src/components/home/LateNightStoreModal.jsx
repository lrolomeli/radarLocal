import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Store, X } from "lucide-react";
import Dialog from "../../ui/Dialog.jsx";
import { storefrontService } from "../../services/storefrontService.js";

const SESSION_KEY = "ecd_late_night_store_modal";

const LateNightStoreModal = () => {
  const [shouldShow, setShouldShow] = useState(() => {
    try {
      return !window.sessionStorage.getItem(SESSION_KEY);
    } catch {
      return true;
    }
  });
  const [open, setOpen] = useState(false);

  const { data: config } = useQuery({
    queryKey: ["late-night-modal"],
    queryFn: () => storefrontService.lateNightModal(),
    enabled: shouldShow,
  });

  useEffect(() => {
    if (!shouldShow || !config?.enabled || !config.business) return;
    try {
      window.sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // Si sessionStorage no está disponible, se muestra una vez por carga.
    }
    setShouldShow(false);
    setOpen(true);
  }, [shouldShow, config]);

  const close = () => setOpen(false);

  if (!config?.enabled || !config.business) return null;

  const { title, body, cta, business } = config;

  return (
    <Dialog open={open} onClose={close} label={title} variant="full">
      <div className="relative shrink-0">
        {business.banner ? (
          <img
            src={business.banner}
            alt=""
            className="h-44 w-full object-cover"
            decoding="async"
          />
        ) : (
          <div className="grid h-44 w-full place-items-center bg-ate-bg-badge text-ate-text-hint">
            <Store size={32} />
          </div>
        )}
        <button
          type="button"
          onClick={close}
          aria-label="Cerrar"
          className="absolute right-3 top-3 ue-touch-target grid place-items-center rounded-full bg-ate-bg-card text-ate-text-primary shadow-ate-card"
        >
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5">
        <h2 className="font-ate-display text-ate-xl leading-snug text-ate-text-primary m-0">
          {title}
        </h2>
        <p className="mt-2 mb-0 whitespace-pre-line text-ate-sm text-ate-text-secondary">
          {body}
        </p>
      </div>

      <div className="shrink-0 border-t border-ate-border p-5">
        <Link
          to={`/${business.slug}`}
          onClick={close}
          className="ue-touch-target inline-flex w-full items-center justify-center rounded-ate-pill bg-ate-ink px-5 py-3 text-ate-sm font-bold text-ate-white no-underline"
        >
          {cta}
        </Link>
        <button
          type="button"
          onClick={close}
          className="ue-touch-target mt-2 w-full rounded-ate-lg border border-ate-border bg-ate-bg-card py-3 text-ate-sm font-semibold text-ate-text-primary"
        >
          Ahora no
        </button>
      </div>
    </Dialog>
  );
};

export default LateNightStoreModal;
