import { Link } from "react-router-dom";
import { Store, Plus, ChevronRight } from "lucide-react";
import { formatPrice } from "../../utils/units.js";

const ProductStack = ({ stack, onAdd, adding = false }) => {
  const { business, products } = stack;

  return (
    <div className="mb-6">
      <Link to={`/${business.slug}`} className="flex items-center gap-2.5 mb-3 no-underline">
        <span className="grid place-items-center w-8 h-8 shrink-0 rounded-full bg-ate-bg-badge overflow-hidden">
          {business.logo ? (
            <img src={business.logo} alt="" className="w-full h-full object-cover" />
          ) : (
            <Store size={16} className="text-ate-text-primary" />
          )}
        </span>
        <span className="flex-1 min-w-0 text-ate-sm font-bold text-ate-text-primary truncate">
          {business.name}
        </span>
      </Link>

      <div className="flex gap-3 overflow-x-auto pb-1 -mx-4 px-4">
        {products.map((product) => (
          <button
            key={product.id}
            type="button"
            onClick={() => onAdd(business, product)}
            disabled={adding}
            className="shrink-0 w-40 text-left rounded-ate-lg bg-ate-bg-card border border-ate-border overflow-hidden p-0 disabled:opacity-60"
          >
            <span className="block h-24 bg-ate-bg-badge">
              {product.image ? (
                <img src={product.image} alt="" loading="lazy" className="w-full h-full object-cover" />
              ) : (
                <span className="grid place-items-center h-full text-ate-text-hint text-ate-2xs">
                  sin foto
                </span>
              )}
            </span>
            <span className="block p-2.5">
              <span className="block text-ate-xs font-semibold text-ate-text-primary line-clamp-2 leading-tight">
                {product.name}
              </span>
              <span className="flex items-center justify-between gap-2 mt-1">
                <span className="text-ate-sm font-bold text-ate-text-primary">
                  {formatPrice(product.price)}
                  {product.unit_short && (
                    <span className="text-ate-2xs font-medium text-ate-text-hint"> /{product.unit_short}</span>
                  )}
                </span>
                <span className="grid place-items-center w-6 h-6 shrink-0 rounded-full bg-ate-black text-white">
                  <Plus size={14} />
                </span>
              </span>
            </span>
          </button>
        ))}

        <Link
          to={`/${business.slug}`}
          className="shrink-0 w-40 flex flex-col items-center justify-center gap-1 rounded-ate-lg bg-ate-bg-card border border-ate-border no-underline text-ate-text-secondary"
        >
          <ChevronRight size={18} />
          <span className="text-ate-xs font-semibold">Ver más</span>
        </Link>
      </div>
    </div>
  );
};

export default ProductStack;
