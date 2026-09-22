import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Search, Boxes } from "lucide-react";
import { catalogService } from "../../services/catalogService.js";
import { unitService } from "../../services/unitService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import ConfirmDialog from "../../ui/ConfirmDialog.jsx";
import Toggle from "../../ui/Toggle.jsx";

const inputClass =
  "w-full h-11 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong";

const EMPTY = { name: "", description: "", category_name: "", unit_key: "pieces", image: "", suggested_price: "", active: true };

const CatalogPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const { data: items, isLoading } = useQuery({
    queryKey: ["super", "catalog"],
    queryFn: () => catalogService.list(),
  });
  const { data: units } = useQuery({ queryKey: ["super", "units"], queryFn: () => unitService.list() });
  const { data: categories } = useQuery({
    queryKey: ["super", "catalog", "categories"],
    queryFn: () => catalogService.categories(),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["super", "catalog"] });

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (items || []).filter(
      (p) =>
        (!term || p.name.toLowerCase().includes(term)) &&
        (!category || p.category_name === category)
    );
  }, [items, search, category]);

  const openNew = () => {
    setEditing(null);
    setForm(EMPTY);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      name: item.name || "",
      description: item.description || "",
      category_name: item.category_name || "",
      unit_key: item.unit_key || "pieces",
      image: item.image || "",
      suggested_price: item.suggested_price ?? "",
      active: item.active !== false,
    });
  };

  const closeModal = () => {
    setEditing(undefined);
    setForm(EMPTY);
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return push("El nombre es requerido", "error");
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description,
        category_name: form.category_name || null,
        unit_key: form.unit_key,
        image: form.image || null,
        suggested_price: form.suggested_price === "" ? null : parseFloat(form.suggested_price),
        active: form.active,
      };
      if (editing) await catalogService.update(editing.id, payload);
      else await catalogService.create(payload);
      refresh();
      queryClient.invalidateQueries({ queryKey: ["super", "catalog", "categories"] });
      push(editing ? "Plantilla actualizada" : "Plantilla creada", "success");
      closeModal();
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const id = toDelete?.id;
    setToDelete(null);
    try {
      await catalogService.remove(id);
      refresh();
      push("Plantilla eliminada", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  return (
    <div className="pb-20">
      <div className="flex gap-2 mb-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ate-text-hint" />
          <input
            className={`${inputClass} pl-9`}
            placeholder="Buscar plantilla…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className={`${inputClass} w-36`} value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Todas</option>
          {categories?.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <p className="text-ate-xs text-ate-text-hint mt-0 mb-4">
        {filtered.length} plantillas · los negocios importan productos individuales de este catálogo.
      </p>

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
          ))}
        </div>
      ) : filtered.length ? (
        <ul className="list-none p-0 m-0 space-y-2">
          {filtered.map((item) => (
            <li key={item.id} className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 flex items-center gap-3">
              <span className="grid place-items-center w-10 h-10 shrink-0 rounded-ate-md bg-ate-bg-badge overflow-hidden">
                {item.image ? (
                  <img src={item.image} alt="" className="w-full h-full object-cover" />
                ) : (
                  <Boxes size={16} className="text-ate-text-hint" />
                )}
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-ate-sm font-semibold text-ate-text-primary truncate">{item.name}</span>
                  {!item.active && (
                    <span className="text-ate-2xs text-ate-text-hint border border-ate-border rounded-ate-pill px-1.5">
                      oculto
                    </span>
                  )}
                </div>
                <span className="text-ate-2xs text-ate-text-hint">
                  {item.category_name || "sin categoría"} · {item.unit_key}
                  {item.suggested_price ? ` · $${item.suggested_price}` : ""}
                </span>
              </div>
              <button
                type="button"
                onClick={() => openEdit(item)}
                aria-label={`Editar ${item.name}`}
                className="text-ate-text-secondary bg-transparent border-none cursor-pointer p-1"
              >
                <Pencil size={15} />
              </button>
              <button
                type="button"
                onClick={() => setToDelete(item)}
                aria-label={`Eliminar ${item.name}`}
                className="text-ate-red bg-transparent border-none cursor-pointer p-1"
              >
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-6 text-center">
          <p className="text-ate-sm text-ate-text-secondary m-0">Sin resultados.</p>
        </div>
      )}

      <button
        type="button"
        onClick={openNew}
        className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 w-[calc(100%-2.5rem)] max-w-[440px] ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold inline-flex items-center justify-center gap-2 shadow-ate-modal"
      >
        <Plus size={18} /> Nueva plantilla
      </button>

      {editing !== undefined && (
        <div className="fixed inset-0 z-[650] flex items-end justify-center">
          <div className="absolute inset-0 bg-black/45" onClick={closeModal} aria-hidden="true" />
          <form
            onSubmit={save}
            role="dialog"
            aria-modal="true"
            aria-label={editing ? "Editar plantilla" : "Nueva plantilla"}
            className="relative w-full max-w-[480px] bg-ate-bg-card rounded-t-ate-lg max-h-[92vh] overflow-y-auto p-5 flex flex-col gap-3"
          >
            <h2 className="text-ate-base font-bold text-ate-text-primary m-0">
              {editing ? "Editar plantilla" : "Nueva plantilla"}
            </h2>
            <label className="block">
              <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Nombre *</span>
              <input className={inputClass} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            </label>
            <label className="block">
              <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Descripción</span>
              <input className={inputClass} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            </label>
            <label className="block">
              <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Categoría</span>
              <input
                className={inputClass}
                list="catalog-categories"
                value={form.category_name}
                onChange={(e) => setForm((f) => ({ ...f, category_name: e.target.value }))}
                placeholder="Ej. frutas"
              />
              <datalist id="catalog-categories">
                {categories?.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </label>
            <label className="block">
              <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Unidad de venta</span>
              <select
                className={inputClass}
                value={form.unit_key}
                onChange={(e) => setForm((f) => ({ ...f, unit_key: e.target.value }))}
              >
                {units?.map((u) => (
                  <option key={u.key} value={u.key}>
                    {u.name} ({u.short_label})
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Precio sugerido</span>
              <input
                className={inputClass}
                type="number"
                min="0"
                step="0.01"
                value={form.suggested_price}
                onChange={(e) => setForm((f) => ({ ...f, suggested_price: e.target.value }))}
              />
            </label>
            <label className="block">
              <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">Imagen (URL)</span>
              <input className={inputClass} value={form.image} onChange={(e) => setForm((f) => ({ ...f, image: e.target.value }))} />
            </label>
            <div className="flex items-center justify-between">
              <span className="text-ate-sm font-semibold text-ate-text-primary">Activa</span>
              <Toggle active={form.active} onToggle={(v) => setForm((f) => ({ ...f, active: v }))} label="Plantilla activa" />
            </div>
            <div className="flex gap-2 mt-2">
              <button
                type="button"
                onClick={closeModal}
                className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-semibold disabled:opacity-50"
              >
                {saving ? "Guardando…" : "Guardar"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Eliminar plantilla"
        message={`¿Eliminar "${toDelete?.name}" del catálogo global?`}
        confirmLabel="Eliminar"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
};

export default CatalogPage;