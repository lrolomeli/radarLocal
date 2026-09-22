import { useState } from "react";
import { productService } from "../../services/productService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import Toggle from "../../ui/Toggle.jsx";
import { formatPrice, unitShort } from "../../utils/units.js";

const inputClass =
  "w-full h-11 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary focus:outline-none focus:border-ate-border-strong";

const QuickEditModal = ({ businessId, product, units, onClose, onSaved }) => {
  const { push } = useToast();
  const [price, setPrice] = useState(product.price ?? "");
  const [stock, setStock] = useState(product.stock ?? "");
  const [available, setAvailable] = useState(product.available !== false);
  const [saving, setSaving] = useState(false);

  const unit = units.find((u) => u.key === product.unit_key);

  const save = async () => {
    const parsed = parseFloat(price);
    if (Number.isNaN(parsed) || parsed < 0) return push("Precio inválido", "error");
    if (stock !== "" && (Number.isNaN(Number(stock)) || Number(stock) < 0)) {
      return push("Stock inválido", "error");
    }
    setSaving(true);
    try {
      const updated = await productService.update(businessId, product.id, {
        price: parsed,
        stock: stock === "" ? null : Number(stock),
        available,
      });
      push("Cambios guardados", "success");
      onSaved(updated);
      onClose();
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[650] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Edición rápida de ${product.name}`}
        className="relative w-full max-w-[480px] bg-ate-bg-card rounded-t-ate-lg p-5 flex flex-col gap-4"
      >
        <div>
          <h2 className="text-ate-base font-bold text-ate-text-primary m-0 leading-tight">{product.name}</h2>
          <p className="text-ate-2xs text-ate-text-hint m-0 mt-0.5">
            {product.category_name || "Sin categoría"} · actual {formatPrice(product.price)}
          </p>
        </div>

        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Precio por {unit ? unit.name.toLowerCase() : unitShort(product.unit_key, units)}
          </span>
          <div className="flex items-center gap-2">
            <span className="text-ate-lg font-bold text-ate-text-secondary">$</span>
            <input
              className={inputClass}
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              autoFocus
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && save()}
            />
          </div>
        </label>

        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Stock
          </span>
          <input
            className={inputClass}
            type="number"
            min="0"
            step="0.001"
            inputMode="decimal"
            placeholder="Vacío = ilimitado"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && save()}
          />
        </label>

        <div className="flex items-center justify-between">
          <span className="text-ate-sm font-semibold text-ate-text-primary">Disponible</span>
          <Toggle active={available} onToggle={setAvailable} label="Producto disponible" />
        </div>

        <div className="flex gap-2">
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
            disabled={saving}
            className="flex-1 ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-semibold disabled:opacity-50"
          >
            {saving ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default QuickEditModal;
