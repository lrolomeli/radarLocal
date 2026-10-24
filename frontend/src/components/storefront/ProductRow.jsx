import { Star, ShoppingCartPlus } from "lucide-react";
import { formatPrice } from "../../utils/units.js";

const ProductRow = ({ product, onOpen, paused = false }) => {
  const soldOut =
    product.stock !== null && product.stock !== undefined && Number(product.stock) <= 0;
  const canAdd = !soldOut && !paused;

  return (
    <li className="relative rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 flex gap-3">
      <span className="grid place-items-center w-16 h-16 shrink-0 rounded-ate-md bg-ate-bg-badge overflow-hidden">
        {product.image ? (
          <img src={product.image} alt="" className="w-full h-full object-cover" loading="lazy"  decoding="async" />
        ) : (
          <span className="text-ate-2xs text-ate-text-hint">sin foto</span>
        )}
      </span>

      <div className="flex-1 min-w-0 flex flex-col pr-12">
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
      </div>

      <button
        type="button"
        onClick={onOpen}
        disabled={!canAdd}
        aria-label="Agregar al carrito"
        className="absolute bottom-3 right-3 grid place-items-center w-11 h-11 ue-touch-target rounded-ate-full bg-ate-bg-card border border-ate-ink text-ate-ink disabled:opacity-60"
      >
        <ShoppingCartPlus size={20} />
      </button>
    </li>
  );
};

export default ProductRow;
