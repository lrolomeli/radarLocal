import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { adminService } from "../../services/adminService.js";
import { useToast } from "../../contexts/ToastContext.jsx";

const inputClass =
  "w-full h-12 px-4 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong";

const ShippingPage = () => {
  const { business } = useOutletContext();
  const queryClient = useQueryClient();
  const { push } = useToast();

  const [range, setRange] = useState(business.delivery_max_distance_km ?? 0.5);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await adminService.updateBusiness(business.id, { delivery_max_distance_km: range });
      queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });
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
            Rango de entrega (km)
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
            Distancia máxima desde el negocio hasta la dirección del cliente.
          </span>
        </label>
      </div>

      <button
        type="button"
        onClick={save}
        disabled={saving}
        className="w-full ue-touch-target rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold disabled:opacity-50"
      >
        {saving ? "Guardando…" : "Guardar cambios"}
      </button>
    </div>
  );
};

export default ShippingPage;
