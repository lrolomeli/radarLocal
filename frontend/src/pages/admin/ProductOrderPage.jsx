import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Check, Loader2, ShoppingBag } from "lucide-react";
import { productService } from "../../services/productService.js";
import { categoryService } from "../../services/categoryService.js";
import { adminService } from "../../services/adminService.js";
import { priceWithUnit } from "../../utils/units.js";
import { useToast } from "../../contexts/ToastContext.jsx";

const ProductOrderPage = () => {
  const { business } = useOutletContext();
  const businessId = business.id;
  const queryClient = useQueryClient();
  const { push } = useToast();

  const [order, setOrder] = useState([]);
  const [saving, setSaving] = useState(false);

  const { data: products, isLoading } = useQuery({
    queryKey: ["admin", businessId, "products", "", ""],
    queryFn: () => productService.list(businessId),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["admin", businessId, "categories"],
    queryFn: () => categoryService.list(businessId),
  });

  const { data: units = [] } = useQuery({
    queryKey: ["admin", businessId, "units"],
    queryFn: () => adminService.units(businessId),
  });

  useEffect(() => {
    if (products) setOrder(products);
  }, [products]);

  const categoryMap = useMemo(
    () => Object.fromEntries((categories || []).map((c) => [c.id, c.name])),
    [categories]
  );

  const move = async (index, delta) => {
    const target = index + delta;
    if (saving || target < 0 || target >= order.length) return;

    const previous = order;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    setOrder(next);
    setSaving(true);

    try {
      await productService.reorder(
        businessId,
        next.map((product) => product.id)
      );
      queryClient.invalidateQueries({ queryKey: ["admin", businessId, "products"] });
      queryClient.invalidateQueries({ queryKey: ["admin", businessId, "product-list"] });
    } catch (err) {
      setOrder(previous);
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-24">
      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <p className="text-ate-xs text-ate-text-secondary m-0">
          Ordena tus productos con las flechas. Este es el orden en que aparecen en tu tienda.
        </p>
      </div>

      <div className="flex items-center justify-between mb-3">
        <p className="text-ate-xs text-ate-text-hint m-0">{order.length} productos</p>
        {saving ? (
          <span className="inline-flex items-center gap-1 text-ate-2xs text-ate-text-hint">
            <Loader2 size={14} className="animate-spin" /> Guardando…
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-ate-2xs text-ate-text-hint">
            <Check size={14} /> Guardado
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-14 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
            />
          ))}
        </div>
      ) : order.length ? (
        <ol className="list-none p-0 m-0 rounded-ate-lg bg-ate-bg-card border border-ate-border divide-y divide-ate-border overflow-hidden">
          {order.map((product, index) => (
            <li key={product.id} className="flex items-center gap-3 px-3 py-2.5">
              <span className="w-6 shrink-0 text-right text-ate-sm font-bold text-ate-text-hint tabular-nums">
                {index + 1}.
              </span>
              <div className="shrink-0 w-12 h-12 rounded-ate-md overflow-hidden border border-ate-border bg-ate-bg-badge">
                {product.image ? (
                  <img
                    src={product.image}
                    alt=""
                    className="w-full h-full object-cover"
                    loading="lazy"
                   decoding="async" />
                ) : (
                  <span className="grid place-items-center w-full h-full text-ate-text-hint text-ate-2xs">
                    —
                  </span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="m-0 text-ate-sm text-ate-text-primary truncate">{product.name}</p>
                <p className="m-0 text-ate-2xs text-ate-text-hint truncate">
                  {categoryMap[product.category_id] || "Sin categoría"} ·{" "}
                  {priceWithUnit(product, units)}
                </p>
              </div>
              <div className="shrink-0 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => move(index, -1)}
                  disabled={saving || index === 0}
                  aria-label={`Subir ${product.name}`}
                  className="grid place-items-center w-9 h-9 rounded-ate-md border border-ate-border bg-ate-bg-card text-ate-text-secondary disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => move(index, 1)}
                  disabled={saving || index === order.length - 1}
                  aria-label={`Bajar ${product.name}`}
                  className="grid place-items-center w-9 h-9 rounded-ate-md border border-ate-border bg-ate-bg-card text-ate-text-secondary disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ArrowDown size={16} />
                </button>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-6 text-center">
          <ShoppingBag className="mx-auto mb-2 text-ate-text-hint" size={28} />
          <p className="text-ate-sm text-ate-text-secondary m-0">
            Este negocio no tiene productos todavía.
          </p>
        </div>
      )}
    </div>
  );
};

export default ProductOrderPage;
