import { Sparkles, ArrowRight, X, Truck } from "lucide-react";
import MexicoMap from "./MexicoMap.jsx";

const LocalCommerceModal = ({ open, onClose, onExplore }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[800] flex items-center justify-center px-5">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Apoya el Comercio Local"
        className="relative w-full max-w-sm rounded-ate-xl overflow-hidden bg-ate-black text-white animate-fade-slide-up"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute top-3 right-3 z-10 grid place-items-center w-9 h-9 rounded-full bg-white/10 text-white border-none cursor-pointer"
        >
          <X size={17} />
        </button>

        <div className="px-6 pt-7 pb-4 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-ate-pill bg-white/10 px-3 py-1 text-ate-2xs font-semibold uppercase tracking-wide text-ate-amber">
            <Sparkles size={12} /> Comercio local
          </span>
          <h2 className="text-ate-2xl font-bold leading-tight mt-3 mb-2">
            Apoya el
            <br />
            Comercio Local
          </h2>
          <p className="text-ate-sm text-white/70 m-0">
            Cada pedido que haces aquí se queda en tu colonia: en la frutería, la tienda y el
            repartidor de tu barrio.
          </p>
        </div>

        <div className="px-5">
          <MexicoMap className="mx-auto max-w-[280px]" />
        </div>

        <div className="px-6 pb-7 pt-2 flex flex-col gap-2">
          <button
            type="button"
            onClick={onExplore}
            className="w-full ue-touch-target rounded-ate-lg bg-ate-amber text-ate-black text-ate-sm font-bold inline-flex items-center justify-center gap-2"
          >
            <Truck size={17} /> Explorar negocios
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full ue-touch-target rounded-ate-lg border border-white/25 bg-transparent text-white text-ate-sm font-semibold inline-flex items-center justify-center gap-1.5"
          >
            Ver el directorio <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default LocalCommerceModal;
