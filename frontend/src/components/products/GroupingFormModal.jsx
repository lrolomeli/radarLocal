import { useRef, useState } from "react";
import { Plus, Pencil, Trash2, Check, X, ImagePlus, Package } from "lucide-react";
import { groupingService } from "../../services/groupingService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import GroupingProductsModal from "./GroupingProductsModal.jsx";

const inputClass =
  "flex-1 h-11 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary focus:outline-none focus:border-ate-border-strong";

const GroupingFormModal = ({ businessId, groupings = [], onClose, onChange }) => {
  const { push } = useToast();
  const [newName, setNewName] = useState("");
  const [newImage, setNewImage] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState("");
  const [editingImage, setEditingImage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [managing, setManaging] = useState(null);
  const createFileRef = useRef(null);
  const editFileRef = useRef(null);

  const create = async () => {
    const name = newName.trim();
    if (!name) return;
    setSaving(true);
    try {
      const created = await groupingService.create(businessId, { name, image: newImage });
      setNewName("");
      setNewImage(null);
      if (createFileRef.current) createFileRef.current.value = "";
      onChange();
      push("Agrupador creado", "success");
      setManaging(created);
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (grouping) => {
    setEditingId(grouping.id);
    setEditingName(grouping.name);
    setEditingImage(null);
  };

  const update = async (id) => {
    const name = editingName.trim();
    if (!name) return;
    setSaving(true);
    try {
      await groupingService.update(businessId, id, { name, image: editingImage });
      setEditingId(null);
      setEditingImage(null);
      if (editFileRef.current) editFileRef.current.value = "";
      onChange();
      push("Agrupador actualizado", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (grouping) => {
    if (
      !window.confirm(
        `¿Eliminar "${grouping.name}"? Los productos quedarán sin agrupador.`
      )
    )
      return;
    try {
      await groupingService.remove(businessId, grouping.id);
      onChange();
      push("Agrupador eliminado", "success");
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
        aria-label="Agrupadores"
        className="relative w-full max-w-[480px] bg-ate-bg-card rounded-t-ate-lg max-h-[92vh] overflow-y-auto p-5"
      >
        <h2 className="text-ate-base font-bold text-ate-text-primary m-0 mb-1">Agrupadores</h2>
        <p className="text-ate-2xs text-ate-text-hint mt-0 mb-4">
          Agrupa productos relacionados (presentaciones o variedades). El cliente elige una
          presentación al comprar.
        </p>

        <div className="rounded-ate-lg border border-ate-border p-3 mb-4">
          <div className="flex gap-2">
            <input
              className={inputClass}
              placeholder="Nombre (ej. Aguacate)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && create()}
            />
            <button
              type="button"
              onClick={create}
              disabled={!newName.trim() || saving}
              className="shrink-0 px-3 rounded-ate-lg bg-ate-black text-white text-ate-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1"
            >
              <Plus size={14} /> Crear
            </button>
          </div>
          <button
            type="button"
            onClick={() => createFileRef.current?.click()}
            className="mt-2 inline-flex items-center gap-1.5 text-ate-2xs text-ate-text-secondary bg-transparent border-none cursor-pointer p-0"
          >
            <ImagePlus size={13} />
            {newImage ? newImage.name : "Imagen (opcional)"}
          </button>
          <input
            ref={createFileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => setNewImage(e.target.files?.[0] || null)}
          />
        </div>

        <ul className="list-none p-0 m-0 space-y-2">
          {groupings.map((grouping) => (
            <li
              key={grouping.id}
              className="flex items-center gap-2 rounded-ate-lg border border-ate-border p-2.5"
            >
              {editingId === grouping.id ? (
                <>
                  <input
                    className={inputClass}
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && update(grouping.id)}
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => editFileRef.current?.click()}
                    aria-label="Cambiar imagen"
                    className="text-ate-text-secondary bg-transparent border-none cursor-pointer p-1"
                  >
                    <ImagePlus size={15} />
                  </button>
                  <input
                    ref={editFileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setEditingImage(e.target.files?.[0] || null)}
                  />
                  <button
                    type="button"
                    onClick={() => update(grouping.id)}
                    disabled={saving}
                    aria-label="Guardar"
                    className="text-ate-green bg-transparent border-none cursor-pointer p-1 disabled:opacity-50"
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
                  {grouping.image && (
                    <img
                      src={grouping.image}
                      alt=""
                      className="w-9 h-9 rounded-ate-md object-cover shrink-0"
                    />
                  )}
                  <span className="flex-1 min-w-0 text-ate-sm text-ate-text-primary truncate">
                    {grouping.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setManaging(grouping)}
                    aria-label={`Productos de ${grouping.name}`}
                    className="shrink-0 inline-flex items-center gap-1 px-2 h-8 rounded-ate-md border border-ate-border bg-ate-bg-card text-ate-text-secondary"
                  >
                    <Package size={14} />
                    <span className="text-ate-2xs">{grouping.product_count}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(grouping)}
                    aria-label={`Editar ${grouping.name}`}
                    className="text-ate-text-secondary bg-transparent border-none cursor-pointer p-1"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(grouping)}
                    aria-label={`Eliminar ${grouping.name}`}
                    className="text-ate-red bg-transparent border-none cursor-pointer p-1"
                  >
                    <Trash2 size={15} />
                  </button>
                </>
              )}
            </li>
          ))}
          {!groupings.length && (
            <li className="text-ate-sm text-ate-text-hint text-center py-4">
              Sin agrupadores todavía.
            </li>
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

      {managing && (
        <GroupingProductsModal
          businessId={businessId}
          grouping={managing}
          onClose={() => setManaging(null)}
          onSaved={onChange}
        />
      )}
    </div>
  );
};

export default GroupingFormModal;
