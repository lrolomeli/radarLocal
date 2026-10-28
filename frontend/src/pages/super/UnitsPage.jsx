import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { unitService } from "../../services/unitService.js";
import { useToast } from "../../contexts/ToastContext.jsx";

const inputClass =
  "px-3 py-2 rounded-ate-sm border border-ate-border bg-ate-bg-badge text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong";

const UnitsPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [draft, setDraft] = useState({ name: "", short_label: "", step: "1", decimals: "0" });
  const [saving, setSaving] = useState(false);

  const { data: units, isLoading } = useQuery({
    queryKey: ["super", "units"],
    queryFn: () => unitService.list(),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["super", "units"] });

  const updateUnit = async (id, fields) => {
    try {
      await unitService.update(id, fields);
      refresh();
    } catch (err) {
      push(err.message, "error");
    }
  };

  const removeUnit = async (unit) => {
    if (!window.confirm(`¿Eliminar "${unit.name}"? Los productos con esta unidad pasarán a "Pieza".`)) return;
    try {
      await unitService.remove(unit.id);
      refresh();
      push("Unidad eliminada", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  const addUnit = async () => {
    if (!draft.name.trim()) return;
    setSaving(true);
    try {
      await unitService.create({
        name: draft.name.trim(),
        short_label: draft.short_label.trim() || undefined,
        step: parseFloat(draft.step) || 1,
        decimals: parseInt(draft.decimals, 10) || 0,
      });
      setDraft({ name: "", short_label: "", step: "1", decimals: "0" });
      refresh();
      push("Unidad creada", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    try {
      await unitService.reset();
      refresh();
      push("Unidades restablecidas", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  return (
    <div className="pb-20 lg:pb-10 lg:grid lg:grid-cols-2 lg:gap-4 lg:items-start">
      <p className="text-ate-xs text-ate-text-secondary mt-0 mb-4 lg:col-span-2">
        Unidades globales de venta. El <strong>step</strong> define el incremento (0.25 = cuartos, 0.5 = medios).
        Las unidades predefinidas no se pueden eliminar.
      </p>

      {isLoading ? (
        <div className="h-40 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
      ) : (
        <ul className="list-none p-0 m-0 space-y-2 mb-5 lg:mb-0">
          {units?.map((u) => (
            <li
              key={u.id}
              className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 flex items-center gap-2"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`text-ate-sm font-semibold ${u.active ? "text-ate-text-primary" : "text-ate-text-hint"}`}>
                    {u.name}
                  </span>
                  <span className="text-ate-2xs text-ate-text-hint">({u.short_label || "—"})</span>
                  {u.is_preset && (
                    <span className="text-ate-2xs text-ate-text-hint border border-ate-border rounded-ate-pill px-1.5">
                      preset
                    </span>
                  )}
                </div>
                <span className="text-ate-2xs text-ate-text-hint">clave: {u.key}</span>
              </div>
              <label className="flex items-center gap-1">
                <span className="text-ate-2xs text-ate-text-secondary">step</span>
                <input
                  type="number"
                  min="0.001"
                  step="any"
                  defaultValue={Number(u.step)}
                  onBlur={(e) => {
                    const val = parseFloat(e.target.value);
                    if (!Number.isNaN(val) && val > 0 && val !== Number(u.step)) {
                      updateUnit(u.id, { step: val });
                    }
                  }}
                  className="w-16 px-1.5 py-1 text-ate-xs rounded-ate-sm border border-ate-border bg-ate-bg-badge text-center outline-none"
                  aria-label={`Step de ${u.name}`}
                />
              </label>
              <button
                type="button"
                onClick={() => updateUnit(u.id, { active: !u.active })}
                className={`px-2 py-1 rounded-ate-sm text-ate-2xs font-semibold border-none cursor-pointer ${
                  u.active ? "bg-ate-bg-badge text-ate-text-secondary" : "bg-ate-ink text-white"
                }`}
              >
                {u.active ? "Ocultar" : "Mostrar"}
              </button>
              <button
                type="button"
                onClick={() => removeUnit(u)}
                aria-label={`Eliminar ${u.name}`}
                className="text-ate-red bg-transparent border-none cursor-pointer p-1"
              >
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <h3 className="text-ate-sm font-semibold text-ate-text-primary m-0 mb-3">Agregar unidad</h3>
        <div className="flex flex-wrap gap-2 mb-2">
          <input
            className={`${inputClass} flex-1 min-w-[120px]`}
            placeholder="Nombre (ej. Medio kilo)"
            value={draft.name}
            onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
          />
          <input
            className={`${inputClass} w-24`}
            placeholder="Corto"
            value={draft.short_label}
            onChange={(e) => setDraft((d) => ({ ...d, short_label: e.target.value }))}
          />
        </div>
        <div className="flex flex-wrap gap-2 items-center mb-3">
          <label className="flex items-center gap-1.5">
            <span className="text-ate-xs text-ate-text-secondary">Step</span>
            <input
              className={`${inputClass} w-20`}
              type="number"
              min="0.001"
              step="any"
              value={draft.step}
              onChange={(e) => setDraft((d) => ({ ...d, step: e.target.value }))}
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span className="text-ate-xs text-ate-text-secondary">Decimales</span>
            <select
              className={inputClass}
              value={draft.decimals}
              onChange={(e) => setDraft((d) => ({ ...d, decimals: e.target.value }))}
            >
              {[0, 1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={addUnit}
            disabled={saving || !draft.name.trim()}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-ate-sm text-ate-xs font-semibold bg-ate-ink text-white disabled:opacity-50"
          >
            <Plus size={14} /> Agregar
          </button>
        </div>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1.5 text-ate-xs font-semibold text-ate-text-secondary bg-transparent border-none cursor-pointer p-0"
        >
          <RotateCcw size={14} /> Restablecer predefinidas
        </button>
      </section>
    </div>
  );
};

export default UnitsPage;