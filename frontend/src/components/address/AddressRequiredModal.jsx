import { Crosshair, MapPin, X } from "lucide-react";

const AddressRequiredModal = ({
  open,
  onClose,
  onAddAddress,
  onUseLocation,
  locating = false,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[700] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Domicilio y ubicación requeridos"
        className="relative w-full max-w-[480px] bg-ate-bg-card rounded-t-ate-lg p-6 pb-8 flex flex-col items-center text-center shadow-ate-modal animate-fade-slide-up"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute right-4 top-4 bg-transparent border-none text-ate-text-secondary cursor-pointer p-1 select-none"
        >
          <X size={18} />
        </button>
        <span className="grid place-items-center w-12 h-12 rounded-full bg-ate-bg-badge text-ate-text-primary">
          <MapPin size={22} />
        </span>
        <h2 className="text-ate-base font-bold text-ate-text-primary m-0 mt-3">
          Falta tu domicilio y ubicación
        </h2>
        <p className="text-ate-sm text-ate-text-secondary mt-2 mb-5">
          Para continuar con tu pedido necesitas registrar tu domicilio y colocar el pin en el
          mapa.
        </p>
        <button
          type="button"
          onClick={onUseLocation}
          disabled={locating}
          className="w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <Crosshair size={17} />
          {locating ? "Ubicando…" : "Usar mi ubicación actual"}
        </button>
        <button
          type="button"
          onClick={onAddAddress}
          disabled={locating}
          className="w-full mt-2 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold disabled:opacity-60"
        >
          Escribir mi dirección
        </button>
        <button
          type="button"
          onClick={onClose}
          className="w-full mt-2 py-2 bg-transparent border-none text-ate-xs text-ate-text-hint cursor-pointer select-none"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
};

export default AddressRequiredModal;
