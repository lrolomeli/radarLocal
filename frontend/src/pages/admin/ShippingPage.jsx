import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { adminService } from "../../services/adminService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import ApplyChangesBar from "../../ui/ApplyChangesBar.jsx";

const inputClass =
  "w-full h-12 px-4 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong";

const ShippingPage = () => {
  const { business } = useOutletContext();
  const queryClient = useQueryClient();
  const { push } = useToast();

  const [range, setRange] = useState(business.delivery_max_distance_km ?? 0.5);
  const [estimate, setEstimate] = useState(business.delivery_time_estimate || "");
  const [saving, setSaving] = useState(false);
  const [baseline, setBaseline] = useState(() => ({
    range: String(business.delivery_max_distance_km ?? 0.5),
    estimate: business.delivery_time_estimate || "",
  }));

  const hasChanges = String(range) !== baseline.range || estimate !== baseline.estimate;

  const save = async () => {
    setSaving(true);
    try {
      await adminService.updateBusiness(business.id, {
        delivery_max_distance_km: range,
        delivery_time_estimate: estimate,
      });
      queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });
      setBaseline({ range: String(range), estimate });
      push("Envío actualizado", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-24">
      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Rango de entrega Aytencargo (km)
          </span>
          <input
            className={inputClass}
            type="number"
            min="0"
            step="0.1"
            value={range}
            onChange={(e) => setRange(e.target.value)}
          />
          <span className="block text-ate-2xs text-ate-text-hint mt-1">
            Distancia máxima desde el negocio hasta la dirección del cliente cuando entrega
            Aytencargo.
          </span>
        </label>
      </div>

      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 mb-4">
        <label className="block">
          <span className="block text-ate-xs font-medium text-ate-text-secondary mb-1.5">
            Tiempo de entrega estimado
          </span>
          <input
            className={inputClass}
            type="text"
            maxLength={120}
            value={estimate}
            onChange={(e) => setEstimate(e.target.value)}
            placeholder="Ej. 30-45 min o puede tardar más de lo habitual"
          />
          <span className="block text-ate-2xs text-ate-text-hint mt-1">
            Se muestra a tus clientes al pedir para avisarles que la entrega puede tardar.
          </span>
        </label>
      </div>

      <ApplyChangesBar visible={hasChanges} saving={saving} onApply={save} />
    </div>
  );
};

export default ShippingPage;
