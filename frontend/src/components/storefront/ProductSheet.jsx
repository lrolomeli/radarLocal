import { useMemo, useState } from "react";
import { X } from "lucide-react";
import QuantityEditor from "../../ui/QuantityEditor.jsx";
import Sheet from "../../ui/Sheet.jsx";
import { formatPrice } from "../../utils/units.js";

const ProductSheet = ({ product, maxItems = null, onClose, onConfirm }) => {
  const options = useMemo(() => product.options || [], [product.options]);
  const hasOptions = options.length > 0;
  const [selectedOptions, setSelectedOptions] = useState(() => {
    const initial = {};
    for (const type of product.options || []) {
      if (type.values?.length) initial[type.id] = type.values[0].name;
    }
    return initial;
  });
  const [quantity, setQuantity] = useState(Number(product.unit_step) || 1);
  const [note, setNote] = useState("");

  const soldOut = product.stock !== null && product.stock !== undefined && Number(product.stock) <= 0;
  const allSelected = !hasOptions || options.every((t) => selectedOptions[t.id]);

  const variantLabel = useMemo(
    () =>
      hasOptions
        ? options
            .map((t) => (selectedOptions[t.id] ? `${t.name}: ${selectedOptions[t.id]}` : null))
            .filter(Boolean)
            .join(" · ")
        : "",
    [hasOptions, options, selectedOptions]
  );

  const unit = {
    step: product.unit_step,
    decimals: product.unit_decimals,
    short_label: product.unit_short,
  };

  const maxStock = product.stock !== null && product.stock !== undefined ? Number(product.stock) : 9999;

  const confirm = () => {
    if (!quantity || quantity <= 0 || !allSelected || soldOut) return;
    onConfirm(product, quantity, variantLabel, note.trim());
  };

  return (
    <Sheet
      open
      onClose={onClose}
      label={product.name}
      zIndex={650}
      panelClassName="overflow-y-auto"
    >
        <div className="relative">
          <div className="h-44 bg-ate-bg-badge">
            {product.image ? (
              <img src={product.image} alt="" className="w-full h-full object-cover"  decoding="async" />
            ) : (
              <span className="grid place-items-center h-full text-ate-text-hint text-ate-2xs">
                sin foto
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="absolute top-3 right-3 grid place-items-center w-9 h-9 rounded-full bg-ate-bg-card/90 text-ate-text-primary"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5">
          <h2 className="text-ate-lg font-bold text-ate-text-primary m-0">{product.name}</h2>
          {product.description && (
            <p className="text-ate-xs text-ate-text-secondary mt-1 mb-0">{product.description}</p>
          )}
          <p className="text-ate-base font-bold text-ate-text-primary mt-2 mb-0">
            {formatPrice(product.price)}
            {product.unit_short && (
              <span className="text-ate-2xs font-medium text-ate-text-hint"> / {product.unit_short}</span>
            )}
          </p>

          {hasOptions &&
            options.map((type) => (
              <div key={type.id} className="mt-4">
                <span className="block text-ate-xs font-semibold text-ate-text-secondary mb-2">
                  {type.name}
                </span>
                <div className="flex flex-wrap gap-2">
                  {(type.values || []).map((value) => {
                    const isSelected = selectedOptions[type.id] === value.name;
                    return (
                      <button
                        key={value.id}
                        type="button"
                        onClick={() =>
                          setSelectedOptions((prev) => ({ ...prev, [type.id]: value.name }))
                        }
                        className={`px-3 py-1.5 rounded-ate-pill text-ate-xs font-semibold border ${
                          isSelected
                            ? "bg-ate-ink text-white border-ate-ink"
                            : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
                        }`}
                      >
                        {value.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

          <div className="mt-4">
            <span className="block text-ate-xs font-semibold text-ate-text-secondary mb-2">
              Cantidad
            </span>
            <QuantityEditor
              value={quantity}
              unit={unit}
              onChange={setQuantity}
              max={Math.min(maxStock, Number.isFinite(maxItems) ? maxItems : 9999)}
            />
          </div>

          <input
            className="mt-4 w-full h-11 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-xs text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong"
            placeholder="Nota (ej. maduras, sin bolsa…)"
            value={note}
            maxLength={300}
            onChange={(e) => setNote(e.target.value)}
          />

          <button
            type="button"
            onClick={confirm}
            disabled={soldOut || !quantity || !allSelected}
            className="mt-5 w-full ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold disabled:opacity-50"
          >
            {soldOut ? "Sin stock" : !allSelected ? "Selecciona opciones" : "Agregar al carrito"}
          </button>
        </div>
    </Sheet>
  );
};

export default ProductSheet;
