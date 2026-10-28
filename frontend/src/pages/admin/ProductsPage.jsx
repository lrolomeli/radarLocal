import { useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, Plus, Pencil, Tag, Layers, CheckSquare, X, Trash2, Star, Package, Download, Upload, Sparkles, ArrowUp, ArrowDown, ArrowUpDown, Check, Copy, Loader2 } from "lucide-react";
import { productService } from "../../services/productService.js";
import { downloadFile, downloadImage } from "../../services/upload.js";
import { slugify } from "../../utils/slug.js";
import { categoryService } from "../../services/categoryService.js";
import { groupingService } from "../../services/groupingService.js";
import { adminService } from "../../services/adminService.js";
import EmptyState from "../../ui/EmptyState.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";
import { formatPrice, priceWithUnit, unitShort } from "../../utils/units.js";
import ProductForm from "../../components/products/ProductForm.jsx";
import QuickEditModal from "../../components/products/QuickEditModal.jsx";
import CategoryManagerModal from "../../components/products/CategoryManagerModal.jsx";
import GroupingFormModal from "../../components/products/GroupingFormModal.jsx";
import AiImportModal from "../../components/products/AiImportModal.jsx";

const isSoldOut = (product) =>
  product.stock !== null && product.stock !== undefined && Number(product.stock) <= 0;

const ProductsPage = () => {
  const { business } = useOutletContext();
  const businessId = business.id;
  const queryClient = useQueryClient();
  const { push } = useToast();

  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [quickEdit, setQuickEdit] = useState(null);
  const [showCategories, setShowCategories] = useState(false);
  const [showGroupings, setShowGroupings] = useState(false);
  const [showAi, setShowAi] = useState(false);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [reorderMode, setReorderMode] = useState(false);
  const [order, setOrder] = useState([]);
  const [savingOrder, setSavingOrder] = useState(false);
  const [copyingList, setCopyingList] = useState(false);
  const csvFileRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: products, isLoading } = useQuery({
    queryKey: ["admin", businessId, "products", debounced, categoryId],
    queryFn: () => productService.list(businessId, { search: debounced, categoryId }),
  });
  const { data: categories } = useQuery({
    queryKey: ["admin", businessId, "categories"],
    queryFn: () => categoryService.list(businessId),
  });
  const { data: units = [] } = useQuery({
    queryKey: ["admin", businessId, "units"],
    queryFn: () => adminService.units(businessId),
  });
  const { data: groupings = [] } = useQuery({
    queryKey: ["admin", businessId, "groupings"],
    queryFn: () => groupingService.list(businessId),
  });
  const { data: reorderProducts, isLoading: loadingReorder } = useQuery({
    queryKey: ["admin", businessId, "products", "reorder"],
    queryFn: () => productService.list(businessId),
    enabled: reorderMode,
  });

  useEffect(() => {
    if (reorderProducts) setOrder(reorderProducts);
  }, [reorderProducts]);

  const refreshProducts = () => queryClient.invalidateQueries({ queryKey: ["admin", businessId, "products"] });
  const refreshCategories = () => queryClient.invalidateQueries({ queryKey: ["admin", businessId, "categories"] });
  const refreshGroupings = () => queryClient.invalidateQueries({ queryKey: ["admin", businessId, "groupings"] });

  const categoryMap = useMemo(
    () => Object.fromEntries((categories || []).map((c) => [c.id, c.name])),
    [categories]
  );

  const toggleSelected = (id) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const exitSelect = () => {
    setSelectMode(false);
    setSelected([]);
  };

  const bulkAvailability = async (available) => {
    try {
      const result = await productService.bulk(businessId, {
        action: "set_available",
        ids: selected,
        available,
      });
      push(`${result.updated} productos actualizados`, "success");
      refreshProducts();
      exitSelect();
    } catch (err) {
      push(err.message, "error");
    }
  };

  const bulkDelete = async () => {
    if (!window.confirm(`¿Eliminar ${selected.length} producto(s)?`)) return;
    try {
      const result = await productService.bulk(businessId, { action: "delete", ids: selected });
      push(`${result.deleted} productos eliminados`, "success");
      refreshProducts();
      exitSelect();
    } catch (err) {
      push(err.message, "error");
    }
  };

  const downloadImageFile = async (product) => {
    if (!product.image) return;
    try {
      const name = slugify(product.name) || "producto";
      await downloadImage(product.image, `${business.slug}-${name}-${product.id}`);
    } catch (err) {
      push(err.message, "error");
    }
  };

  const removeOne = async (product) => {
    if (!window.confirm(`¿Eliminar "${product.name}"?`)) return;
    try {
      await productService.remove(businessId, product.id);
      push("Producto eliminado", "success");
      refreshProducts();
    } catch (err) {
      push(err.message, "error");
    }
  };

  const importCsv = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setImporting(true);
    try {
      const result = await productService.importCsv(businessId, file);
      const errors = result.errors?.length ? ` (${result.errors.length} con error)` : "";
      push(`${result.created} creados, ${result.updated} actualizados${errors}`, "success", 5000);
      if (result.errors?.length) console.warn("[CSV] errores:", result.errors);
      refreshProducts();
      refreshCategories();
    } catch (err) {
      push(err.message, "error");
    } finally {
      setImporting(false);
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      await downloadFile(productService.csvPath(businessId), `productos-${business.slug}.csv`);
    } catch (err) {
      push(err.message, "error");
    } finally {
      setExporting(false);
    }
  };

  const enterReorder = () => {
    setSelectMode(false);
    setSelected([]);
    setReorderMode(true);
  };

  const moveProduct = async (index, delta) => {
    const target = index + delta;
    if (savingOrder || target < 0 || target >= order.length) return;

    const previous = order;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    setOrder(next);
    setSavingOrder(true);

    try {
      await productService.reorder(businessId, next.map((product) => product.id));
      queryClient.invalidateQueries({ queryKey: ["admin", businessId, "products"] });
    } catch (err) {
      setOrder(previous);
      push(err.message, "error");
    } finally {
      setSavingOrder(false);
    }
  };

  const copyList = async () => {
    setCopyingList(true);
    try {
      const available = await productService.list(businessId, { available: true });
      const items = (available || []).filter((product) => !isSoldOut(product));
      if (!items.length) {
        push("No hay productos disponibles", "info");
        return;
      }
      const text = items
        .map((product, index) => `${index + 1}. ${product.name} — ${priceWithUnit(product, units)}`)
        .join("\n");
      await navigator.clipboard.writeText(text);
      push("Lista copiada", "success");
    } catch {
      push("No se pudo copiar la lista", "error");
    } finally {
      setCopyingList(false);
    }
  };

  return (
    <div className="pb-[calc(6rem+env(safe-area-inset-bottom,0px))]">
      {reorderMode && (
        <div>
          <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-ate-md font-semibold text-ate-text-primary m-0">
                  Ordenar productos
                </h2>
                <p className="text-ate-xs text-ate-text-hint m-0 mt-0.5">
                  Mueve con las flechas. Este orden se refleja en tu tienda.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReorderMode(false)}
                className="shrink-0 rounded-ate-lg border border-ate-border bg-ate-bg-card px-3 py-2 text-ate-2xs font-semibold text-ate-text-primary"
              >
                Listo
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 mt-3">
              <p className="text-ate-xs text-ate-text-hint m-0">{order.length} productos</p>
              {savingOrder ? (
                <span className="inline-flex items-center gap-1 text-ate-2xs text-ate-text-hint">
                  <Loader2 size={14} className="animate-spin" /> Guardando…
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-ate-2xs text-ate-text-hint">
                  <Check size={14} /> Guardado
                </span>
              )}
            </div>
          </div>

          {loadingReorder ? (
            <div className="space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-16 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
                />
              ))}
            </div>
          ) : order.length ? (
            <ul className="list-none p-0 m-0 space-y-2">
              {order.map((product, index) => (
                <li
                  key={product.id}
                  className="flex items-center gap-3 rounded-ate-lg bg-ate-bg-card border border-ate-border p-2.5"
                >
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
                        decoding="async"
                      />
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
                  <div className="shrink-0 flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => moveProduct(index, -1)}
                      disabled={savingOrder || index === 0}
                      aria-label={`Subir ${product.name}`}
                      className="grid place-items-center w-10 h-10 ue-touch-target rounded-ate-md border border-ate-border bg-ate-bg-card text-ate-text-secondary disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <ArrowUp size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveProduct(index, 1)}
                      disabled={savingOrder || index === order.length - 1}
                      aria-label={`Bajar ${product.name}`}
                      className="grid place-items-center w-10 h-10 ue-touch-target rounded-ate-md border border-ate-border bg-ate-bg-card text-ate-text-secondary disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <ArrowDown size={16} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={Package}
              title="Aún no tienes productos."
              description="Agrega el primero desde la vista normal."
            />
          )}
        </div>
      )}

      {!reorderMode && (
        <>
      <div className="flex gap-2 mb-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ate-text-hint" />
          <input
            className="w-full h-11 pl-9 pr-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong"
            placeholder="Buscar producto…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button
          type="button"
          onClick={() => (selectMode ? exitSelect() : setSelectMode(true))}
          aria-label={selectMode ? "Cancelar selección" : "Seleccionar productos"}
          className={`shrink-0 grid place-items-center w-11 h-11 rounded-ate-lg border ${
            selectMode ? "bg-ate-ink border-ate-ink text-white" : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
          }`}
        >
          {selectMode ? <X size={18} /> : <CheckSquare size={18} />}
        </button>
        <button
          type="button"
          onClick={() => setShowCategories(true)}
          aria-label="Categorías"
          className="shrink-0 grid place-items-center w-11 h-11 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-secondary"
        >
          <Tag size={18} />
        </button>
        <button
          type="button"
          onClick={() => setShowGroupings(true)}
          aria-label="Agrupadores"
          className="shrink-0 grid place-items-center w-11 h-11 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-secondary"
        >
          <Layers size={18} />
        </button>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-3 -mb-1">
        <button
          type="button"
          onClick={() => setCategoryId("")}
          className={`shrink-0 px-3 py-1.5 rounded-ate-pill text-ate-2xs font-semibold border ${
            !categoryId ? "bg-ate-ink text-white border-ate-black" : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
          }`}
        >
          Todas
        </button>
        {(categories || []).map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategoryId(String(c.id))}
            className={`shrink-0 px-3 py-1.5 rounded-ate-pill text-ate-2xs font-semibold border ${
              categoryId === String(c.id)
                ? "bg-ate-ink text-white border-ate-black"
                : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-1.5 mb-3">
        <button
          type="button"
          onClick={() => csvFileRef.current?.click()}
          disabled={importing}
          className="ue-touch-target inline-flex items-center justify-center gap-1 rounded-ate-lg border border-ate-border bg-ate-bg-card px-2 text-ate-3xs font-semibold text-ate-text-secondary disabled:opacity-50"
        >
          <Upload size={14} /> {importing ? "Importando…" : "Importar CSV"}
        </button>
        <button
          type="button"
          onClick={exportCsv}
          disabled={exporting}
          className="ue-touch-target inline-flex items-center justify-center gap-1 rounded-ate-lg border border-ate-border bg-ate-bg-card px-2 text-ate-3xs font-semibold text-ate-text-secondary disabled:opacity-50"
        >
          <Download size={14} /> {exporting ? "Exportando…" : "Exportar CSV"}
        </button>
        <button
          type="button"
          onClick={() => setShowAi(true)}
          className="ue-touch-target inline-flex items-center justify-center gap-1 rounded-ate-lg border border-ate-border bg-ate-bg-card px-2 text-ate-3xs font-semibold text-ate-text-secondary"
        >
          <Sparkles size={14} /> Importar con IA
        </button>
      </div>
      <input
        ref={csvFileRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={importCsv}
      />

      <div className="flex items-center justify-between gap-2 mt-1 mb-3">
        <p className="text-ate-xs text-ate-text-hint m-0">{products?.length ?? 0} productos</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={enterReorder}
            className="ue-touch-target inline-flex items-center gap-1 bg-transparent p-0 text-ate-2xs font-semibold text-ate-text-link"
          >
            <ArrowUpDown size={14} /> Reordenar
          </button>
          <button
            type="button"
            onClick={copyList}
            disabled={copyingList}
            className="ue-touch-target inline-flex items-center gap-1 bg-transparent p-0 text-ate-2xs font-semibold text-ate-text-link disabled:opacity-50"
          >
            <Copy size={14} /> {copyingList ? "Copiando…" : "Copiar lista"}
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-40 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
          ))}
        </div>
      ) : products?.length ? (
        <ul className="list-none p-0 m-0 grid grid-cols-2 gap-3">
          {products.map((product) => {
            const isSelected = selected.includes(product.id);
            const hasStock = product.stock !== null && product.stock !== undefined;
            const soldOut = !product.available || (hasStock && Number(product.stock) <= 0);
            return (
              <li
                key={product.id}
                className={`rounded-ate-lg bg-ate-bg-card border overflow-hidden flex flex-col ${
                  isSelected ? "border-ate-black" : "border-ate-border"
                }`}
              >
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => (selectMode ? toggleSelected(product.id) : setQuickEdit(product))}
                    className="block w-full aspect-square bg-ate-bg-badge border-none p-0 cursor-pointer overflow-hidden"
                    aria-label={`${product.name} — editar precio`}
                  >
                    {product.image ? (
                      <img src={product.image} alt="" className="w-full h-full object-cover" loading="lazy"  decoding="async" />
                    ) : (
                      <span className="grid place-items-center w-full h-full text-ate-text-hint text-ate-xs">
                        sin imagen
                      </span>
                    )}
                  </button>
                  {selectMode && (
                    <button
                      type="button"
                      onClick={() => toggleSelected(product.id)}
                      aria-label={`Seleccionar ${product.name}`}
                      className={`absolute top-2 left-2 grid place-items-center w-6 h-6 rounded-ate-sm border ${
                        isSelected ? "bg-ate-ink border-ate-ink text-white" : "bg-ate-bg-card/90 border-ate-border"
                      }`}
                    >
                      {isSelected ? <CheckSquare size={14} /> : null}
                    </button>
                  )}
                  {product.is_featured && (
                    <span className="absolute top-2 right-2 grid place-items-center w-6 h-6 rounded-full bg-ate-amber-bg">
                      <Star size={14} className="text-ate-amber" />
                    </span>
                  )}
                  {soldOut && (
                    <span className="absolute inset-x-0 bottom-0 bg-ate-black/75 text-white text-ate-2xs text-center py-1">
                      Agotado
                    </span>
                  )}
                </div>
                <div className="p-2.5 flex flex-col gap-1 flex-1">
                  <span className="text-ate-xs font-semibold text-ate-text-primary leading-tight line-clamp-2">
                    {product.name}
                  </span>
                  <span className="text-ate-2xs text-ate-text-hint truncate">
                    {categoryMap[product.category_id] || "Sin categoría"}
                  </span>
                  <span className="text-ate-2xs text-ate-text-hint">
                    {hasStock ? `Stock: ${Number(product.stock)}` : "Stock: ilimitado"}
                  </span>
                  <span className="text-ate-sm font-bold text-ate-text-primary mt-auto">
                    {formatPrice(product.price)}
                    <span className="text-ate-2xs font-medium text-ate-text-hint">
                      {" "}/ {unitShort(product.unit_key, units)}
                    </span>
                  </span>
                  <div className="flex gap-1.5 mt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(product);
                        setShowForm(true);
                      }}
                      className="flex-1 ue-touch-target rounded-ate-md border border-ate-border bg-ate-bg-card text-ate-text-secondary inline-flex items-center justify-center"
                      aria-label={`Editar ${product.name}`}
                    >
                      <Pencil size={14} />
                    </button>
                    {product.image && (
                      <button
                        type="button"
                        onClick={() => downloadImageFile(product)}
                        className="flex-1 ue-touch-target rounded-ate-md border border-ate-border bg-ate-bg-card text-ate-text-secondary inline-flex items-center justify-center"
                        aria-label={`Descargar imagen de ${product.name}`}
                      >
                        <Download size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeOne(product)}
                      className="flex-1 ue-touch-target rounded-ate-md border border-ate-border bg-ate-bg-card text-ate-red inline-flex items-center justify-center"
                      aria-label={`Eliminar ${product.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          icon={Package}
          title={search || categoryId ? "Sin resultados." : "Aún no tienes productos."}
          description={
            search || categoryId
              ? "Prueba con otro término o quita el filtro."
              : "Agrega el primero desde el botón de abajo."
          }
        />
      )}

      {!selectMode && (
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setShowForm(true);
          }}
          className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 w-[calc(100%-2.5rem)] max-w-[440px] ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold inline-flex items-center justify-center gap-2 shadow-ate-modal"
        >
          <Plus size={18} /> Nuevo producto
        </button>
      )}

      {selectMode && selected.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-40 bg-ate-bg-card border-t border-ate-border px-3 pt-3 ue-safe-bottom flex gap-2 max-w-[480px] mx-auto">
          <button
            type="button"
            onClick={() => bulkAvailability(false)}
            className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-xs font-semibold"
          >
            Agotar ({selected.length})
          </button>
          <button
            type="button"
            onClick={() => bulkAvailability(true)}
            className="flex-1 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-xs font-semibold"
          >
            Disponible
          </button>
          <button
            type="button"
            onClick={bulkDelete}
            aria-label="Eliminar seleccionados"
            className="shrink-0 grid place-items-center w-11 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-red"
          >
            <Trash2 size={16} />
          </button>
        </div>
      )}

        </>
      )}

      {showForm && (
        <ProductForm
          businessId={businessId}
          businessSlug={business.slug}
          product={editing}
          categories={categories || []}
          units={units}
          onClose={() => {
            setShowForm(false);
            setEditing(null);
          }}
          onSaved={refreshProducts}
          onCategoriesChange={refreshCategories}
        />
      )}

      {quickEdit && (
        <QuickEditModal
          businessId={businessId}
          product={quickEdit}
          units={units}
          onClose={() => setQuickEdit(null)}
          onSaved={refreshProducts}
        />
      )}

      {showCategories && (
        <CategoryManagerModal
          businessId={businessId}
          categories={categories || []}
          onClose={() => setShowCategories(false)}
          onChange={refreshCategories}
        />
      )}

      {showGroupings && (
        <GroupingFormModal
          businessId={businessId}
          groupings={groupings}
          onClose={() => setShowGroupings(false)}
          onChange={refreshGroupings}
        />
      )}

      {showAi && (
        <AiImportModal
          businessId={businessId}
          units={units}
          categories={categories || []}
          onClose={() => setShowAi(false)}
          onImported={() => {
            refreshProducts();
            refreshCategories();
          }}
        />
      )}
    </div>
  );
};

export default ProductsPage;
