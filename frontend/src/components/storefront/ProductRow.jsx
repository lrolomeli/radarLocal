import { Plus, Star } from "lucide-react";
import QuantityEditor from "../../ui/QuantityEditor.jsx";
import { formatPrice } from "../../utils/units.js";

const ProductRow = ({ product, quantity, onQuantityChange, onAdd, onOpen, disabled = false }) => {
  const unit = {
    step: product.unit_step,
    decimals: product.unit_decimals,
    short_label: product.unit_short,
  };
  const soldOut =
    product.stock !== null && product.stock !== undefined && Number(product.stock) <= 0;

  return (
    <li className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 flex gap-3">
      <span className="grid place-items-center w-16 h-16 shrink-0 rounded-ate-md bg-ate-bg-badge overflow-hidden">
        {product.image ? (
          <img src={product.image} alt="" className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <span className="text-ate-2xs text-ate-text-hint">sin foto</span>
        )}
      </span>

      <div className="flex-1 min-w-0 flex flex-col">
        <span className="flex items-center gap-1 text-ate-sm font-semibold text-ate-text-primary leading-tight">
          {product.is_featured && <Star size={12} className="text-ate-amber shrink-0" />}
          <span className="line-clamp-2">{product.name}</span>
        </span>
        {product.description && (
          <span className="text-ate-2xs text-ate-text-hint line-clamp-1">{product.description}</span>
        )}
        {soldOut && (
          <span className="text-ate-2xs font-semibold text-ate-red mt-0.5">Agotado</span>
        )}
        <span className="text-ate-sm font-bold text-ate-text-primary mt-1">
          {formatPrice(product.price)}
          {product.unit_short && (
            <span className="text-ate-2xs font-medium text-ate-text-hint"> / {product.unit_short}</span>
          )}
        </span>

        {(product.options || []).length > 0 ? (
          <button
            type="button"
            onClick={onOpen}
            disabled={disabled || soldOut}
            className="mt-2 w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-xs font-semibold disabled:opacity-60"
          >
            Elegir opciones
          </button>
        ) : (
          <div className="flex items-center justify-between gap-2 mt-2">
            <QuantityEditor value={quantity} unit={unit} onChange={onQuantityChange} />
            <button
              type="button"
              onClick={onAdd}
              disabled={disabled || soldOut}
              aria-label={`Agregar ${product.name}`}
              className="grid place-items-center w-9 h-9 shrink-0 rounded-full bg-ate-black text-white disabled:opacity-60"
            >
              <Plus size={17} />
            </button>
          </div>
        )}
      </div>
    </li>
  );
};

export default ProductRow;
