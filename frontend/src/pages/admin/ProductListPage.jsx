import { useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Copy, ShoppingBag } from "lucide-react";
import { productService } from "../../services/productService.js";
import { adminService } from "../../services/adminService.js";
import { priceWithUnit } from "../../utils/units.js";
import { useToast } from "../../contexts/ToastContext.jsx";

const isSoldOut = (product) =>
  product.stock !== null && product.stock !== undefined && Number(product.stock) <= 0;

const ProductListPage = () => {
  const { business } = useOutletContext();
  const businessId = business.id;
  const { push } = useToast();

  const { data: products, isLoading } = useQuery({
    queryKey: ["admin", businessId, "product-list"],
    queryFn: () => productService.list(businessId, { available: true }),
  });

  const { data: units = [] } = useQuery({
    queryKey: ["admin", businessId, "units"],
    queryFn: () => adminService.units(businessId),
  });

  const items = useMemo(
    () => (products || []).filter((product) => !isSoldOut(product)),
    [products]
  );

  const copyList = async () => {
    const text = items
      .map((product, index) => `${index + 1}. ${product.name} — ${priceWithUnit(product, units)}`)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      push("Lista copiada", "success");
    } catch {
      push("No se pudo copiar la lista", "error");
    }
  };

  return (
    <div className="pb-24">
      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <p className="text-ate-xs text-ate-text-secondary m-0">
          Comparte esta lista con el cliente para que elija el número del producto que desea ordenar.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-12 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
            />
          ))}
        </div>
      ) : items.length ? (
        <>
          <ol className="list-none p-0 m-0 rounded-ate-lg bg-ate-bg-card border border-ate-border divide-y divide-ate-border overflow-hidden">
            {items.map((product, index) => (
              <li key={product.id} className="flex items-center gap-3 px-4 py-3">
                <span className="w-6 shrink-0 text-right text-ate-sm font-bold text-ate-text-hint tabular-nums">
                  {index + 1}.
                </span>
                <span className="flex-1 min-w-0 text-ate-sm text-ate-text-primary">
                  {product.name}
                </span>
                <span className="shrink-0 text-ate-sm font-semibold text-ate-text-secondary tabular-nums">
                  {priceWithUnit(product, units)}
                </span>
              </li>
            ))}
          </ol>

          <button
            type="button"
            onClick={copyList}
            className="mt-4 w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold inline-flex items-center justify-center gap-2"
          >
            <Copy size={18} /> Copiar lista
          </button>
        </>
      ) : (
        <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-6 text-center">
          <ShoppingBag className="mx-auto mb-2 text-ate-text-hint" size={28} />
          <p className="text-ate-sm text-ate-text-secondary m-0">
            Este negocio no tiene productos disponibles.
          </p>
        </div>
      )}
    </div>
  );
};

export default ProductListPage;
