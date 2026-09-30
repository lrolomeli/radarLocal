import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, CheckSquare, Square, ArrowLeft } from "lucide-react";
import { productService } from "../../services/productService.js";
import { groupingService } from "../../services/groupingService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { formatPrice } from "../../utils/units.js";

const GroupingProductsModal = ({ businessId, grouping, onClose, onSaved }) => {
  const { push } = useToast();
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState(null);

  const { data: products = [], isLoading } = useQuery({
    queryKey: ["admin", businessId, "products", "all"],
    queryFn: () => productService.list(businessId),
  });
  const { data: detail } = useQuery({
    queryKey: ["admin", businessId, "grouping", grouping.id],
    queryFn: () => groupingService.get(businessId, grouping.id),
  });

  useEffect(() => {
    if (detail && selected === null) {
      setSelected(new Set(detail.product_ids || []));
    }
  }, [detail, selected]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return products;
    return products.filter((p) => p.name.toLowerCase().includes(term));
  }, [products, search]);

  const toggle = (id) => {
    setSelected((prev) => {
      const next = new Set(prev || []);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const save = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await groupingService.setProducts(businessId, grouping.id, [...selected]);
      push("Productos del agrupador actualizados", "success");
      onSaved?.();
      onClose();
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const count = selected?.size ?? 0;

  return (
    <div className="fixed inset-0 z-[700] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Productos de ${grouping.name}`}
        className="relative w-full max-w-[480px] bg-ate-bg-card rounded-t-ate-lg max-h-[92vh] flex flex-col"
      >
        <div className="shrink-0 px-5 pt-5 pb-3 border-b border-ate-border flex items-start gap-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="Volver"
            className="grid place-items-center w-9 h-9 shrink-0 rounded-full bg-ate-bg-badge text-ate-text-secondary"
          >
            <ArrowLeft size={17} />
          </button>
          <div className="min-w-0">
            <h2 className="m-0 text-ate-base font-bold text-ate-text-primary truncate">
              {grouping.name}
            </h2>
            <p className="m-0 text-ate-2xs text-ate-text-hint">
              Elige los productos que forman parte de este agrupador.
            </p>
          </div>
        </div>

        <div className="shrink-0 px-4 pt-3">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ate-text-hint" />
            <input
              className="w-full h-11 pl-9 pr-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong"
              placeholder="Buscar producto…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2">
          {isLoading ? (
            [0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-16 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
              />
            ))
          ) : filtered.length ? (
            filtered.map((product) => {
              const isSelected = selected?.has(product.id) ?? false;
              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => toggle(product.id)}
                  aria-pressed={isSelected}
                  className={`w-full text-left flex items-center gap-3 rounded-ate-lg border p-2.5 ${
                    isSelected ? "border-ate-black bg-ate-bg-card" : "border-ate-border bg-ate-bg-card"
                  }`}
                >
                  {isSelected ? (
                    <CheckSquare size={20} className="shrink-0 text-ate-black" />
                  ) : (
                    <Square size={20} className="shrink-0 text-ate-text-hint" />
                  )}
                  <span className="grid place-items-center w-12 h-12 shrink-0 rounded-ate-md bg-ate-bg-badge overflow-hidden">
                    {product.image ? (
                      <img src={product.image} alt="" loading="lazy" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-ate-2xs text-ate-text-hint">sin foto</span>
                    )}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-ate-sm font-semibold text-ate-text-primary truncate">
                      {product.name}
                    </span>
                    <span className="block text-ate-xs font-bold text-ate-text-primary">
                      {formatPrice(product.price)}
                    </span>
                  </span>
                </button>
              );
            })
          ) : (
            <p className="text-ate-sm text-ate-text-hint text-center py-6">
              {search ? "Sin resultados." : "Aún no tienes productos."}
            </p>
          )}
        </div>

        <div className="shrink-0 px-4 py-3 border-t border-ate-border flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving || selected === null}
            className="flex-1 ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-semibold disabled:opacity-50"
          >
            {saving ? "Guardando…" : `Guardar (${count})`}
          </button>
        </div>
      </div>
    </div>
  );
};

export default GroupingProductsModal;
