import { X } from "lucide-react";
import { formatPrice } from "../../utils/units.js";

const GroupingPicker = ({ grouping, products = [], onSelect, onClose }) => (
  <div className="fixed inset-0 z-[640] flex items-end justify-center">
    <div className="absolute inset-0 bg-black/45" onClick={onClose} aria-hidden="true" />
    <div
      role="dialog"
      aria-modal="true"
      aria-label={grouping.name}
      className="relative w-full max-w-[480px] bg-ate-bg-card rounded-t-ate-lg max-h-[85vh] flex flex-col animate-fade-slide-up"
    >
      <div className="shrink-0 px-5 pt-5 pb-3 border-b border-ate-border flex items-start justify-between gap-3">
        <div>
          <h3 className="m-0 text-ate-lg font-bold text-ate-text-primary">{grouping.name}</h3>
          <p className="m-0 text-ate-sm text-ate-text-secondary mt-1">Elige una presentación</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-badge text-ate-text-secondary"
        >
          <X size={17} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {products.map((product) => {
          const soldOut =
            product.stock !== null && product.stock !== undefined && Number(product.stock) <= 0;
          const hasOptions = (product.options || []).length > 0;
          return (
            <button
              key={product.id}
              type="button"
              disabled={soldOut}
              onClick={() => onSelect(product)}
              className="w-full text-left flex items-center gap-3 rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 disabled:opacity-50"
            >
              <span className="grid place-items-center w-16 h-16 shrink-0 rounded-ate-md bg-ate-bg-badge overflow-hidden">
                {product.image ? (
                  <img src={product.image} alt="" loading="lazy" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-ate-2xs text-ate-text-hint">sin foto</span>
                )}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-ate-sm font-semibold text-ate-text-primary">
                  {product.name}
                </span>
                {hasOptions && (
                  <span className="inline-block mt-0.5 px-2 py-0.5 rounded-ate-pill bg-ate-bg-badge text-ate-2xs text-ate-text-secondary">
                    Opciones
                  </span>
                )}
                {soldOut && (
                  <span className="block text-ate-2xs font-semibold text-ate-red mt-0.5">Agotado</span>
                )}
                <span className="block text-ate-sm font-bold text-ate-text-primary mt-1">
                  {formatPrice(product.price)}
                  {product.unit_short && (
                    <span className="text-ate-2xs font-medium text-ate-text-hint">
                      {" "}
                      / {product.unit_short}
                    </span>
                  )}
                </span>
              </span>
            </button>
          );
        })}
        {!products.length && (
          <p className="text-ate-sm text-ate-text-hint text-center py-6">
            Este agrupador no tiene productos disponibles.
          </p>
        )}
      </div>
    </div>
  </div>
);

export default GroupingPicker;
