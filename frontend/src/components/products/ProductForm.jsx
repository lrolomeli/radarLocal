import { useState, useRef } from "react";
import { Download, ImagePlus, Plus, Trash2, X } from "lucide-react";
import { productService } from "../../services/productService.js";
import { categoryService } from "../../services/categoryService.js";
import { downloadImage } from "../../services/upload.js";
import { slugify } from "../../utils/slug.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import Toggle from "../../ui/Toggle.jsx";
import Sheet from "../../ui/Sheet.jsx";

const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

const inputClass =
  "w-full h-11 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong";

const labelClass = "block text-ate-xs font-medium text-ate-text-secondary mb-1.5";

const buildForm = (product) => ({
  name: product?.name || "",
  price: product?.price ?? "",
  unit_key: product?.unit_key || "pieces",
  category_id: product?.category_id ? String(product.category_id) : "",
  description: product?.description || "",
  stock: product?.stock ?? "",
  available: product?.available !== false,
  is_featured: Boolean(product?.is_featured),
});

const buildOptions = (product) =>
  (product?.options || []).map((type) => ({
    name: type.name || "",
    values: (type.values || []).map((v) => (typeof v === "string" ? v : v.name)).join(", "),
  }));

const ProductForm = ({
  businessId,
  businessSlug,
  product,
  categories,
  units,
  onClose,
  onSaved,
  onCategoriesChange,
}) => {
  const { push } = useToast();
  const isEdit = Boolean(product);
  const fileRef = useRef(null);
  const dragDepth = useRef(0);

  const [form, setForm] = useState(buildForm(product));
  const [options, setOptions] = useState(() => buildOptions(product));
  const [initial] = useState(() => ({
    form: buildForm(product),
    options: buildOptions(product),
  }));
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(product?.image || "");
  const [clearedImage, setClearedImage] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [saving, setSaving] = useState(false);

  const imageChanged = Boolean(file) || (clearedImage && Boolean(product?.image));
  const isDirty =
    JSON.stringify({ form, options, imageChanged }) !==
    JSON.stringify({ form: initial.form, options: initial.options, imageChanged: false });
  const showActions = !isEdit || isDirty;

  const applyFile = (selected) => {
    if (!selected) return;
    if (!selected.type.startsWith("image/")) {
      return push("Formato no permitido. Usa JPG, PNG, WebP, GIF o AVIF.", "error");
    }
    if (selected.size > MAX_IMAGE_BYTES) {
      return push("La imagen supera el límite de 20 MB", "error");
    }
    setFile(selected);
    setClearedImage(false);
    setPreview((prev) => {
      if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
      return URL.createObjectURL(selected);
    });
  };

  const pickImage = (event) => {
    applyFile(event.target.files?.[0]);
    event.target.value = "";
  };

  const onDragEnter = (event) => {
    event.preventDefault();
    dragDepth.current += 1;
    setDragging(true);
  };

  const onDragOver = (event) => {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  };

  const onDragLeave = (event) => {
    event.preventDefault();
    dragDepth.current -= 1;
    if (dragDepth.current <= 0) {
      dragDepth.current = 0;
      setDragging(false);
    }
  };

  const onDrop = (event) => {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    applyFile(event.dataTransfer?.files?.[0]);
  };

  const downloadCurrentImage = async () => {
    if (!product?.image) return;
    try {
      const name = slugify(product.name) || "producto";
      const prefix = businessSlug ? `${businessSlug}-` : "";
      await downloadImage(product.image, `${prefix}${name}-${product.id}`);
    } catch (err) {
      push(err.message, "error");
    }
  };

  const addCategory = async () => {
    const name = newCategory.trim();
    if (!name) return;
    try {
      const created = await categoryService.create(businessId, name);
      onCategoriesChange?.(created);
      setForm((f) => ({ ...f, category_id: String(created.id) }));
      setNewCategory("");
      setShowNewCategory(false);
    } catch (err) {
      push(err.message, "error");
    }
  };

  const addOptionType = () => setOptions((prev) => [...prev, { name: "", values: "" }]);
  const updateOptionType = (index, patch) =>
    setOptions((prev) => prev.map((o, i) => (i === index ? { ...o, ...patch } : o)));
  const removeOptionType = (index) => setOptions((prev) => prev.filter((_, i) => i !== index));
  const serializeOptions = () =>
    options
      .map((o) => ({
        name: o.name.trim(),
        values: o.values
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean),
      }))
      .filter((o) => o.name && o.values.length);

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) return push("El nombre es requerido", "error");
    if (form.price === "" || Number.isNaN(parseFloat(form.price))) {
      return push("El precio es requerido", "error");
    }
    if (form.stock !== "" && (Number.isNaN(Number(form.stock)) || Number(form.stock) < 0)) {
      return push("El stock es inválido", "error");
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        price: parseFloat(form.price),
        unit_key: form.unit_key,
        category_id: form.category_id || null,
        description: form.description,
        stock: form.stock === "" ? null : Number(form.stock),
        available: form.available,
        is_featured: form.is_featured,
        options: serializeOptions(),
        image: clearedImage && !file ? null : undefined,
      };
      const saved = isEdit
        ? await productService.update(businessId, product.id, payload, file)
        : await productService.create(businessId, payload, file);
      push(isEdit ? "Producto actualizado" : "Producto creado", "success");
      onSaved(saved);
      onClose();
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const discardChanges = () => {
    setPreview((prev) => {
      if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
      return product?.image || "";
    });
    setFile(null);
    setClearedImage(false);
    setForm({ ...initial.form });
    setOptions(initial.options.map((option) => ({ ...option })));
  };

  const cancel = () => {
    if (isEdit) discardChanges();
    else onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      label={isEdit ? "Editar producto" : "Nuevo producto"}
      zIndex={650}
      panelClassName="overflow-y-auto"
    >
      <form onSubmit={submit} className="p-5 flex flex-col gap-3">
        <h2 className="text-ate-base font-bold text-ate-text-primary m-0">
          {isEdit ? "Editar producto" : "Nuevo producto"}
        </h2>

        <div
          className="flex gap-3 items-center"
          onDragEnter={onDragEnter}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
        >
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className={`relative grid place-items-center w-20 h-20 shrink-0 rounded-ate-lg bg-ate-bg-badge border border-dashed overflow-hidden ${
              dragging ? "border-ate-border-strong" : "border-ate-border"
            }`}
            aria-label="Subir imagen"
          >
            {preview ? (
              <img src={preview} alt="" className="w-full h-full object-cover"  decoding="async" />
            ) : (
              <ImagePlus size={20} className="text-ate-text-hint" />
            )}
          </button>
          <div className="flex-1">
            <span className={labelClass}>Imagen</span>
            <p className="text-ate-2xs text-ate-text-hint m-0">
              Arrastra o toca para subir. JPG, PNG o WebP; se optimiza automáticamente.
            </p>
            {preview && (
              <div className="mt-1.5 flex items-center gap-3">
                {product?.image && !file && (
                  <button
                    type="button"
                    onClick={downloadCurrentImage}
                    className="inline-flex ue-touch-target items-center gap-1 text-ate-2xs font-semibold text-ate-text-link bg-transparent border-none cursor-pointer p-0"
                  >
                    <Download size={12} /> Descargar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    setPreview("");
                    setClearedImage(true);
                  }}
                  className="inline-flex ue-touch-target items-center gap-1 text-ate-2xs text-ate-red bg-transparent border-none cursor-pointer p-0"
                >
                  <X size={12} /> Quitar
                </button>
              </div>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" onChange={pickImage} className="hidden" />
        </div>

        <label className="block">
          <span className={labelClass}>Nombre *</span>
          <input
            className={inputClass}
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />
        </label>

        <div className="flex gap-3">
          <label className="block flex-1">
            <span className={labelClass}>Precio *</span>
            <input
              className={inputClass}
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={form.price}
              onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
            />
          </label>
          <label className="block w-32">
            <span className={labelClass}>Unidad</span>
            <select
              className={inputClass}
              value={form.unit_key}
              onChange={(e) => setForm((f) => ({ ...f, unit_key: e.target.value }))}
            >
              {units.map((u) => (
                <option key={u.key} value={u.key}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div>
          <span className={labelClass}>Categoría</span>
          <div className="flex gap-2">
            <select
              className={inputClass}
              value={form.category_id}
              onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value }))}
            >
              <option value="">Sin categoría</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowNewCategory((v) => !v)}
              className="shrink-0 px-3 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-xs font-semibold text-ate-text-primary"
            >
              + Nueva
            </button>
          </div>
          {showNewCategory && (
            <div className="flex gap-2 mt-2">
              <input
                className={inputClass}
                placeholder="Nombre de la categoría"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
              />
              <button
                type="button"
                onClick={addCategory}
                disabled={!newCategory.trim()}
                className="shrink-0 px-3 rounded-ate-lg bg-ate-ink text-white text-ate-xs font-semibold disabled:opacity-50"
              >
                Crear
              </button>
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className={labelClass}>Variantes (opcional)</span>
            <button
              type="button"
              onClick={addOptionType}
              className="inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-text-link bg-transparent border-none cursor-pointer p-0"
            >
              <Plus size={12} /> Agregar
            </button>
          </div>
          <p className="text-ate-2xs text-ate-text-hint m-0 mb-2">
            Etiquetas descriptivas como Talla o Color. El cliente las elige al agregar al carrito.
          </p>
          <div className="flex flex-col gap-2">
            {options.map((option, index) => (
              <div
                key={index}
                className="flex gap-2 items-center rounded-ate-lg border border-ate-border p-2"
              >
                <input
                  className="w-28 h-10 px-2 rounded-ate-md bg-ate-bg-input border border-ate-border text-ate-xs text-ate-text-primary focus:outline-none focus:border-ate-border-strong"
                  placeholder="Tipo (Talla)"
                  value={option.name}
                  onChange={(e) => updateOptionType(index, { name: e.target.value })}
                />
                <input
                  className="flex-1 min-w-0 h-10 px-2 rounded-ate-md bg-ate-bg-input border border-ate-border text-ate-xs text-ate-text-primary focus:outline-none focus:border-ate-border-strong"
                  placeholder="Valores separados por coma"
                  value={option.values}
                  onChange={(e) => updateOptionType(index, { values: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() => removeOptionType(index)}
                  aria-label="Quitar variante"
                  className="shrink-0 text-ate-red bg-transparent border-none cursor-pointer p-1"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <label className="block">
          <span className={labelClass}>Stock</span>
          <input
            className={inputClass}
            type="number"
            min="0"
            step="0.001"
            inputMode="decimal"
            placeholder="Vacío = ilimitado"
            value={form.stock}
            onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))}
          />
          <span className="block text-ate-2xs text-ate-text-hint mt-1">
            Déjalo vacío para no controlar inventario.
          </span>
        </label>

        <label className="block">
          <span className={labelClass}>Descripción</span>
          <textarea
            className={`${inputClass} h-20 py-2 resize-none`}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
        </label>

        <div className="flex items-center justify-between">
          <span className="text-ate-sm font-semibold text-ate-text-primary">Disponible</span>
          <Toggle
            active={form.available}
            onToggle={(v) => setForm((f) => ({ ...f, available: v }))}
            label="Producto disponible"
          />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-ate-sm font-semibold text-ate-text-primary">Destacado</span>
          <Toggle
            active={form.is_featured}
            onToggle={(v) => setForm((f) => ({ ...f, is_featured: v }))}
            label="Producto destacado"
          />
        </div>

        {showActions && (
          <div className="sticky bottom-0 z-20 -mx-5 -mb-5 mt-2 border-t border-ate-border bg-ate-bg-card px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={cancel}
                className="flex-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-sm font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-semibold disabled:opacity-50"
              >
                {saving
                  ? isEdit
                    ? "Aplicando…"
                    : "Creando…"
                  : isEdit
                    ? "Aplicar cambios"
                    : "Crear producto"}
              </button>
            </div>
          </div>
        )}
      </form>
    </Sheet>
  );
};

export default ProductForm;
