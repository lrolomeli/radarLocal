import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Store, X } from "lucide-react";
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
      <div className="flex shrink-0 items-center justify-between gap-3 px-5 pt-5">
        <span className="inline-flex min-w-0 items-center gap-1.5 rounded-ate-pill bg-ate-bg-badge px-3 py-1 text-ate-2xs font-semibold text-ate-text-secondary">
          <Store size={14} className="shrink-0" aria-hidden="true" />
          <span className="truncate">{business.name}</span>
        </span>
        <button
          type="button"
          onClick={close}
          aria-label="Cerrar"
          className="ue-touch-target grid shrink-0 place-items-center rounded-full bg-ate-bg-badge text-ate-text-primary"
        >
          <X size={18} />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="shrink-0 px-5 pt-5">
          <p className="m-0 text-ate-2xs font-semibold uppercase tracking-wide text-ate-text-hint">
            Pedido a la tienda
          </p>
          <h2 className="m-0 mt-2 font-ate-display text-ate-3xl leading-[1.05] tracking-tight text-ate-text-primary">
            {title}
          </h2>
          <p className="m-0 mt-3 whitespace-pre-line text-ate-base leading-relaxed text-ate-text-secondary">
            {body}
          </p>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 py-5">
          <div className="w-full overflow-hidden rounded-ate-lg border border-ate-border bg-ate-bg-badge">
            {business.banner ? (
              <img
                src={business.banner}
                alt=""
                className="h-56 w-full object-cover"
                decoding="async"
              />
            ) : (
              <div className="grid h-56 w-full place-items-center text-ate-text-hint">
                <Store size={40} aria-hidden="true" />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="shrink-0 border-t border-ate-border p-5">
        <Link
          to={`/${business.slug}`}
          onClick={close}
          className="ue-touch-target inline-flex w-full items-center justify-center gap-2 rounded-ate-pill bg-ate-ink px-5 py-3.5 text-ate-base font-bold text-ate-white no-underline"
        >
          {cta}
          <ArrowRight size={18} aria-hidden="true" />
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
