import { Check, MapPin, Plus, X } from "lucide-react";
import { formatAddress } from "../../utils/addressFields.js";

const AddressPickerModal = ({ open, addresses = [], selectedId, onSelect, onAddNew, onClose }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[650] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Elige tu dirección de entrega"
        className="relative w-full max-w-[480px] bg-ate-bg-card rounded-t-ate-lg max-h-[92vh] flex flex-col shadow-ate-modal animate-fade-slide-up"
      >
        <div className="shrink-0 px-5 pt-5 flex items-center justify-between">
          <h2 className="m-0 text-ate-base font-bold text-ate-text-primary">
            Elige tu dirección de entrega
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="bg-transparent border-none text-ate-text-secondary cursor-pointer p-1 select-none"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {addresses.length ? (
            <ul className="list-none p-0 m-0 space-y-2">
              {addresses.map((address) => {
                const selected = address.id === selectedId;
                const hasLocation = Boolean(address.latitude && address.longitude);
                return (
                  <li key={address.id}>
                    <button
                      type="button"
                      onClick={() => onSelect?.(address.id)}
                      className={`w-full text-left rounded-ate-lg border p-3 flex gap-3 items-start ${
                        selected
                          ? "border-ate-black bg-ate-bg-badge"
                          : "border-ate-border bg-ate-bg-card"
                      }`}
                    >
                      <MapPin
                        size={16}
                        className={`shrink-0 mt-0.5 ${
                          hasLocation ? "text-ate-green" : "text-ate-amber"
                        }`}
                      />
                      <span className="flex-1 min-w-0">
                        <span className="block text-ate-xs font-semibold text-ate-text-primary">
                          {address.label || "Dirección"}
                        </span>
                        <span className="block text-ate-2xs text-ate-text-hint">
                          {formatAddress(address)}
                        </span>
                        {address.notes && (
                          <span className="block text-ate-2xs text-ate-text-hint mt-0.5">
                            Notas: {address.notes}
                          </span>
                        )}
                        {!hasLocation && (
                          <span className="block text-ate-2xs text-ate-amber mt-0.5">
                            Sin ubicación en el mapa — edítala para poder pedir
                          </span>
                        )}
                      </span>
                      {selected && <Check size={16} className="shrink-0 mt-0.5 text-ate-green" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-ate-sm text-ate-text-secondary text-center py-6 m-0">
              Aún no tienes direcciones guardadas.
            </p>
          )}
        </div>

        <div className="shrink-0 p-5 border-t border-ate-border">
          <button
            type="button"
            onClick={onAddNew}
            className="w-full ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-link text-ate-sm font-semibold inline-flex items-center justify-center gap-2"
          >
            <Plus size={16} /> Agregar nueva dirección
          </button>
        </div>
      </div>
    </div>
  );
};

export default AddressPickerModal;
