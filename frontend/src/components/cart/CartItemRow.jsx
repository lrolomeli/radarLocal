import { useState } from "react";
import { Trash2, MessageSquarePlus } from "lucide-react";
import QuantityEditor from "../../ui/QuantityEditor.jsx";
import { formatPrice } from "../../utils/units.js";

const CartItemRow = ({ item, max = 9999, onQuantityChange, onNoteChange, onRemove }) => {
  const [showNote, setShowNote] = useState(Boolean(item.note));

  const unit = {
    step: item.unit_step,
    decimals: item.unit_decimals,
    short_label: item.unit_short,
  };

  return (
    <li className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3">
      <div className="flex gap-3">
        <span className="grid place-items-center w-14 h-14 shrink-0 rounded-ate-md bg-ate-bg-badge overflow-hidden">
          {item.image ? (
            <img src={item.image} alt="" className="w-full h-full object-cover"  decoding="async" />
          ) : (
            <span className="text-ate-2xs text-ate-text-hint">sin foto</span>
          )}
        </span>
        <div className="flex-1 min-w-0">
          <span className="block text-ate-sm font-semibold text-ate-text-primary leading-tight">
            {item.name}
          </span>
          {item.variant_label && (
            <span className="block text-ate-2xs text-ate-text-hint">{item.variant_label}</span>
          )}
          <span className="block text-ate-2xs text-ate-text-hint">
            {formatPrice(item.price)}
            {item.unit_short ? ` / ${item.unit_short}` : ""}
          </span>
          <span className="block text-ate-sm font-bold text-ate-text-primary mt-0.5">
            {formatPrice(item.price * item.quantity)}
          </span>
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Quitar ${item.name}`}
          className="self-start text-ate-red bg-transparent border-none cursor-pointer p-1"
        >
          <Trash2 size={16} />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 mt-2.5">
        <QuantityEditor
          value={item.quantity}
          unit={unit}
          onChange={onQuantityChange}
          min={0}
          max={max}
        />
        <button
          type="button"
          onClick={() => setShowNote((v) => !v)}
          className={`inline-flex items-center gap-1 text-ate-2xs font-semibold bg-transparent border-none cursor-pointer px-1 ${
            item.note ? "text-ate-text-link" : "text-ate-text-hint"
          }`}
        >
          <MessageSquarePlus size={14} /> {item.note ? "Editar nota" : "Nota"}
        </button>
      </div>

      {(showNote || item.note) && (
        <input
          className="mt-2 w-full h-10 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-xs text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong"
          placeholder="Ej. sin bolsa, maduras, picado…"
          value={item.note || ""}
          maxLength={300}
          onChange={(e) => onNoteChange(e.target.value)}
        />
      )}
    </li>
  );
};

export default CartItemRow;
