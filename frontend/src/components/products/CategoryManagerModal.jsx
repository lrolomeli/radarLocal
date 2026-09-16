import { useState } from "react";
import { Plus, Pencil, Trash2, Check, X } from "lucide-react";
import { categoryService } from "../../services/categoryService.js";
import { useToast } from "../../contexts/ToastContext.jsx";

const inputClass =
  "flex-1 h-11 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary focus:outline-none focus:border-ate-border-strong";

const CategoryManagerModal = ({ businessId, categories, onClose, onChange }) => {
  const { push } = useToast();
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState("");

  const create = async () => {
    const name = newName.trim();
    if (!name) return;
    try {
      await categoryService.create(businessId, name);
      onChange();
      setNewName("");
      push("Categoría creada", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  const rename = async (id) => {
    const name = editingName.trim();
    if (!name) return;
    try {
      await categoryService.update(businessId, id, name);
      onChange();
      setEditingId(null);
      push("Categoría actualizada", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  const remove = async (category) => {
    if (!window.confirm(`¿Eliminar "${category.name}"? Sus productos quedarán sin categoría.`)) return;
    try {
      await categoryService.remove(businessId, category.id);
      onChange();
      push("Categoría eliminada", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  return (
    <div className="fixed inset-0 z-[650] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Categorías"
        className="relative w-full max-w-[480px] bg-ate-bg-card rounded-t-ate-lg max-h-[92vh] overflow-y-auto p-5"
      >
        <h2 className="text-ate-base font-bold text-ate-text-primary m-0 mb-4">Categorías</h2>

        <div className="flex gap-2 mb-4">
          <input
            className={inputClass}
            placeholder="Nueva categoría"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && create()}
          />
          <button
            type="button"
            onClick={create}
            disabled={!newName.trim()}
            className="shrink-0 px-3 rounded-ate-lg bg-ate-black text-white text-ate-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1"
          >
            <Plus size={14} /> Agregar
          </button>
        </div>

        <ul className="list-none p-0 m-0 space-y-2">
          {categories.map((category) => (
            <li
              key={category.id}
              className="flex items-center gap-2 rounded-ate-lg border border-ate-border p-2.5"
            >
              {editingId === category.id ? (
                <>
                  <input
                    className={inputClass}
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && rename(category.id)}
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => rename(category.id)}
                    aria-label="Guardar"
                    className="text-ate-green bg-transparent border-none cursor-pointer p-1"
                  >
                    <Check size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    aria-label="Cancelar"
                    className="text-ate-text-hint bg-transparent border-none cursor-pointer p-1"
                  >
                    <X size={16} />
                  </button>
                </>
              ) : (
                <>
                  <span className="flex-1 text-ate-sm text-ate-text-primary">{category.name}</span>
                  <span className="text-ate-2xs text-ate-text-hint">{category.products_count}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(category.id);
                      setEditingName(category.name);
                    }}
                    aria-label={`Renombrar ${category.name}`}
                    className="text-ate-text-secondary bg-transparent border-none cursor-pointer p-1"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(category)}
                    aria-label={`Eliminar ${category.name}`}
                    className="text-ate-red bg-transparent border-none cursor-pointer p-1"
                  >
                    <Trash2 size={15} />
                  </button>
                </>
              )}
            </li>
          ))}
          {!categories.length && (
            <li className="text-ate-sm text-ate-text-hint text-center py-4">Sin categorías todavía.</li>
          )}
        </ul>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold"
        >
          Cerrar
        </button>
      </div>
    </div>
  );
};

export default CategoryManagerModal;
