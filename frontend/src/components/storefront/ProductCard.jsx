import { Star, ShoppingCartPlus } from "lucide-react";
import { formatPrice } from "../../utils/units.js";

const ProductCard = ({ product, onOpen, paused = false }) => {
  const soldOut =
    product.stock !== null && product.stock !== undefined && Number(product.stock) <= 0;
  const canAdd = !soldOut && !paused;

  return (
    <li className="rounded-ate-lg bg-ate-bg-card border border-ate-border overflow-hidden flex flex-col">
      <button
        type="button"
        onClick={onOpen}
        disabled={soldOut}
        aria-label={`Ver ${product.name}`}
        className="relative block w-full aspect-square bg-ate-bg-badge border-none p-0 cursor-pointer overflow-hidden"
      >
        {product.image ? (
          <img src={product.image} alt="" className="w-full h-full object-cover" loading="lazy"  decoding="async" />
        ) : (
          <span className="grid place-items-center w-full h-full text-ate-2xs text-ate-text-hint">
            sin foto
          </span>
        )}
        {product.is_featured && (
          <span className="absolute top-2 right-2 grid place-items-center w-6 h-6 rounded-ate-full bg-ate-amber-bg">
            <Star size={14} className="text-ate-amber" />
          </span>
        )}
        {soldOut && (
          <span className="absolute inset-x-0 bottom-0 bg-ate-ink/80 text-white text-ate-2xs text-center py-1 font-semibold">
            Agotado
          </span>
        )}
      </button>

      <div className="p-2.5 flex flex-col gap-1 flex-1">
        <span className="text-ate-xs font-semibold text-ate-text-primary leading-tight line-clamp-2">
          {product.name}
        </span>
        <span className="mt-auto flex items-center justify-between gap-2">
          <span className="text-ate-sm font-bold text-ate-text-primary truncate">
            {formatPrice(product.price)}
            {product.unit_short && (
              <span className="text-ate-2xs font-medium text-ate-text-hint"> / {product.unit_short}</span>
            )}
          </span>
          <button
            type="button"
            onClick={onOpen}
            disabled={!canAdd}
            aria-label="Agregar al carrito"
            className="grid place-items-center w-11 h-11 shrink-0 ue-touch-target rounded-ate-full bg-ate-bg-card border border-ate-ink text-ate-ink disabled:opacity-60"
          >
            <ShoppingCartPlus size={18} />
          </button>
        </span>
      </div>
    </li>
  );
};

export default ProductCard;
