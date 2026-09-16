import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Check, Download } from "lucide-react";
import { adminCatalogService } from "../../services/adminCatalogService.js";
import { productService } from "../../services/productService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { formatPrice } from "../../utils/units.js";

const inputClass =
  "w-full h-11 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong";

const CatalogImportModal = ({ businessId, units, onClose, onImported }) => {
  const { push } = useToast();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [prices, setPrices] = useState({});
  const [importing, setImporting] = useState(false);

  const { data: items, isLoading } = useQuery({
    queryKey: ["admin", businessId, "catalog"],
    queryFn: () => adminCatalogService.list(businessId),
  });
  const { data: categories } = useQuery({
    queryKey: ["admin", businessId, "catalog", "categories"],
    queryFn: () => adminCatalogService.categories(businessId),
  });

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (items || []).filter(
      (item) =>
        (!term || item.name.toLowerCase().includes(term)) &&
        (!category || item.category_name === category)
    );
  }, [items, search, category]);

  const selectedCount = Object.keys(prices).length;

  const toggle = (item) => {
    setPrices((prev) => {
      const next = { ...prev };
      if (next[item.id] !== undefined) {
        delete next[item.id];
      } else {
        next[item.id] = item.suggested_price != null ? String(item.suggested_price) : "";
      }
      return next;
    });
  };

  const runImport = async () => {
    const list = Object.entries(prices)
      .map(([id, price]) => ({
        catalog_product_id: Number(id),
        price: price === "" ? null : parseFloat(price),
      }))
      .filter((item) => item.price === null || item.price >= 0);

    const invalid = Object.values(prices).some((p) => p !== "" && (Number.isNaN(parseFloat(p)) || parseFloat(p) < 0));
    if (invalid) return push("Hay precios inválidos", "error");
    if (!list.length) return push("Selecciona al menos un producto", "error");

    setImporting(true);
    try {
      const result = await productService.importFromCatalog(businessId, list);
      push(`${result.count} productos importados`, "success");
      onImported();
      onClose();
    } catch (err) {
      push(err.message, "error");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[650] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Importar del catálogo"
        className="relative w-full max-w-[480px] bg-ate-bg-card rounded-t-ate-lg max-h-[92vh] flex flex-col"
      >
        <div className="p-4 border-b border-ate-border">
          <h2 className="text-ate-base font-bold text-ate-text-primary m-0 mb-3">
            Importar del catálogo global
          </h2>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ate-text-hint" />
              <input
                className={`${inputClass} pl-9`}
                placeholder="Buscar…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select className={`${inputClass} w-32`} value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">Todas</option>
              {categories?.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {isLoading ? (
            <div className="space-y-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-14 rounded-ate-lg bg-ate-bg-badge animate-skeleton-pulse" />
              ))}
            </div>
          ) : filtered.length ? (
            <ul className="list-none p-0 m-0 space-y-2">
              {filtered.map((item) => {
                const selected = prices[item.id] !== undefined;
                return (
                  <li
                    key={item.id}
                    className={`rounded-ate-lg border p-2.5 ${
                      selected ? "border-ate-black bg-ate-bg-badge" : "border-ate-border"
                    }`}
                  >
                    <button
                      type="button"
                      disabled={item.imported}
                      onClick={() => toggle(item)}
                      className="flex items-center gap-3 w-full text-left bg-transparent border-none p-0 cursor-pointer disabled:opacity-50"
                    >
                      <span
                        className={`grid place-items-center w-6 h-6 shrink-0 rounded-ate-sm border ${
                          selected ? "bg-ate-black border-ate-black text-white" : "border-ate-border"
                        }`}
                      >
                        {item.imported ? <Check size={13} className="text-ate-green" /> : selected ? <Check size={13} /> : null}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-ate-sm font-medium text-ate-text-primary truncate">
                          {item.name}
                        </span>
                        <span className="block text-ate-2xs text-ate-text-hint">
                          {item.category_name || "sin categoría"}
                          {item.suggested_price ? ` · sugerido ${formatPrice(item.suggested_price)}` : ""}
                          {item.imported ? " · ya importado" : ""}
                        </span>
                      </span>
                    </button>
                    {selected && (
                      <div className="flex items-center gap-2 mt-2 pl-9">
                        <span className="text-ate-xs text-ate-text-secondary">Precio</span>
                        <input
                          className={`${inputClass} h-9 w-28`}
                          type="number"
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          value={prices[item.id]}
                          onChange={(e) => setPrices((prev) => ({ ...prev, [item.id]: e.target.value }))}
                        />
                        <span className="text-ate-2xs text-ate-text-hint">
                          por {units.find((u) => u.key === item.unit_key)?.short_label || item.unit_key}
                        </span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-ate-sm text-ate-text-hint text-center py-8">Sin resultados.</p>
          )}
        </div>

        <div className="p-4 border-t border-ate-border flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={runImport}
            disabled={importing || !selectedCount}
            className="flex-1 ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            <Download size={15} />
            {importing ? "Importando…" : `Importar${selectedCount ? ` (${selectedCount})` : ""}`}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CatalogImportModal;
