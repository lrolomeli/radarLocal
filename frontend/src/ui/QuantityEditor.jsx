import { Minus, Plus } from "lucide-react";

const QuantityEditor = ({ value, unit, onChange, min = 0, max = 9999, disabled = false }) => {
  const step = Number(unit?.step) || 1;
  const decimals = Number(unit?.decimals) || 0;
  const short = unit?.short_label || unit?.short || "";

  const round = (n) => Number(n.toFixed(Math.min(decimals + 2, 6)));
  const snap = (n) => Math.round(n / step) * step;
  const clamp = (n) => Math.min(max, Math.max(min, n));
  const display = (n) => round(n).toFixed(decimals);

  const change = (next) => {
    if (disabled) return;
    onChange(clamp(round(snap(next))));
  };

  return (
    <div className="inline-flex items-center rounded-ate-lg border border-ate-border bg-ate-bg-card overflow-hidden">
      <button
        type="button"
        onClick={() => change(Number(value) - step)}
        disabled={disabled || Number(value) <= min}
        aria-label="Quitar"
        className="grid place-items-center w-9 h-9 text-ate-text-primary disabled:opacity-30"
      >
        <Minus size={14} />
      </button>
      <label className="flex items-baseline gap-1 px-1">
        <input
          type="text"
          inputMode="decimal"
          value={display(value)}
          disabled={disabled}
          onChange={(e) => {
            const n = parseFloat(e.target.value);
            if (!Number.isNaN(n)) onChange(clamp(n));
          }}
          onBlur={(e) => {
            const n = parseFloat(e.target.value);
            change(Number.isNaN(n) ? 0 : n);
          }}
          aria-label="Cantidad"
          className="w-12 text-center text-ate-sm font-semibold text-ate-text-primary bg-transparent border-none outline-none"
        />
        {short && <span className="text-ate-2xs text-ate-text-hint">{short}</span>}
      </label>
      <button
        type="button"
        onClick={() => change(Number(value) + step)}
        disabled={disabled}
        aria-label="Agregar"
        className="grid place-items-center w-9 h-9 text-ate-text-primary disabled:opacity-30"
      >
        <Plus size={14} />
      </button>
    </div>
  );
};

export default QuantityEditor;
