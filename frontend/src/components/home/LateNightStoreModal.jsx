import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Store, X } from "lucide-react";
import Dialog from "../../ui/Dialog.jsx";

const SESSION_KEY = "ecd_late_night_store_modal";
const STORE_SLUG = "tiendita-abarrotes";

const LateNightStoreModal = () => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let seen = false;
    try {
      seen = Boolean(window.sessionStorage.getItem(SESSION_KEY));
      if (!seen) window.sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // Si sessionStorage no está disponible, se muestra una vez por carga.
    }
    if (!seen) setOpen(true);
  }, []);

  const close = () => setOpen(false);

  return (
    <Dialog open={open} onClose={close} label="¿Te lo llevamos de la tienda?">
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <span className="grid place-items-center w-11 h-11 shrink-0 rounded-full bg-ate-bg-badge">
            <Store size={20} className="text-ate-ink" />
          </span>
          <button
            type="button"
            onClick={close}
            aria-label="Cerrar"
            className="ue-touch-target shrink-0 grid place-items-center rounded-full bg-ate-bg-badge text-ate-text-primary"
          >
            <X size={18} />
          </button>
        </div>

        <h2 className="font-ate-display text-ate-xl leading-snug text-ate-text-primary m-0 mt-3">
          ¿Te lo llevamos de la tienda?
        </h2>
        <p className="text-ate-sm text-ate-text-secondary mt-2 mb-0">
          ¿Es tarde y no quieres salir? ¿Ya es la quinta vez que te mandan a la tienda? ¿Tienes
          trabajo que terminar?
        </p>
        <p className="text-ate-sm text-ate-text-secondary mt-2 mb-0">
          Dinos qué necesitas que te llevemos de la tienda. No te limites por 5 pesos.
        </p>

        <Link
          to={`/${STORE_SLUG}`}
          onClick={close}
          className="ue-touch-target mt-4 inline-flex w-full items-center justify-center rounded-ate-pill bg-ate-ink text-ate-white text-ate-sm font-bold px-5 py-3 no-underline"
        >
          Abrir tienda de abarrotes
        </Link>
        <button
          type="button"
          onClick={close}
          className="ue-touch-target mt-2 w-full rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold py-3"
        >
          Ahora no
        </button>
      </div>
    </Dialog>
  );
};

export default LateNightStoreModal;
