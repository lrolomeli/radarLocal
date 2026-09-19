import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Percent, Save } from "lucide-react";
import { superSettingsService } from "../../services/superSettingsService.js";
import { useToast } from "../../contexts/ToastContext.jsx";

const SettingsPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [rate, setRate] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: settings, isLoading } = useQuery({
    queryKey: ["super", "settings"],
    queryFn: () => superSettingsService.get(),
  });

  useEffect(() => {
    if (settings?.commission_rate !== undefined) {
      setRate(String(settings.commission_rate));
    }
  }, [settings]);

  const save = async () => {
    const parsed = parseFloat(rate);
    if (Number.isNaN(parsed) || parsed < 0 || parsed > 100) {
      return push("La comisión debe estar entre 0 y 100", "error");
    }
    setSaving(true);
    try {
      await superSettingsService.update({ commission_rate: parsed });
      queryClient.invalidateQueries({ queryKey: ["super", "settings"] });
      push("Comisión actualizada y precios recalculados", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-20">
      <p className="text-ate-xs text-ate-text-secondary mt-0 mb-4">
        La comisión se aplica sobre el <strong>precio base</strong> que captura cada negocio.
        El precio público se redondea con techo a pesos enteros:
        <span className="text-ate-text-primary font-semibold"> ceil(base × (1 + comisión / 100))</span>.
        Al guardar se recalculan todos los productos.
      </p>

      {isLoading ? (
        <div className="h-32 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
      ) : (
        <section className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
          <div className="flex items-center gap-2 mb-3">
            <Percent size={16} className="text-ate-text-secondary" />
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">Comisión global</h2>
          </div>
          <label className="block">
            <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
              Porcentaje (%)
            </span>
            <input
              type="number"
              min="0"
              max="100"
              step="0.5"
              inputMode="decimal"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              className="w-32 px-3 py-2 rounded-ate-sm border border-ate-border bg-ate-bg-badge text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong"
            />
          </label>
          <div className="mt-4">
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-ate-sm text-ate-xs font-semibold bg-ate-black text-white disabled:opacity-50"
            >
              <Save size={14} /> {saving ? "Guardando…" : "Guardar y recalcular"}
            </button>
          </div>
        </section>
      )}
    </div>
  );
};

export default SettingsPage;
