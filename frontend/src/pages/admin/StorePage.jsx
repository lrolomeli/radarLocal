import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { EyeOff } from "lucide-react";
import { adminService } from "../../services/adminService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import Toggle from "../../ui/Toggle.jsx";

const StorePage = () => {
  const { business } = useOutletContext();
  const queryClient = useQueryClient();
  const { push } = useToast();

  const published = business.active !== false;
  const publicationPending = published === false && Boolean(business.publication_requested_at);
  const [paused, setPaused] = useState(business.orders_paused === true);
  const [saving, setSaving] = useState(false);

  const setActive = async (active) => {
    const nextPaused = !active;
    setSaving(true);
    try {
      await adminService.updateBusiness(business.id, { orders_paused: nextPaused });
      setPaused(nextPaused);
      queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });
      push(
        nextPaused
          ? "Tienda pausada: no recibirá pedidos"
          : "Tienda activa: ya recibe pedidos",
        "success"
      );
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-24">
      <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-ate-md font-semibold text-ate-text-primary m-0">Tienda</h2>
            <p className="text-ate-xs text-ate-text-hint m-0 mt-0.5">
              {paused
                ? "No acepta pedidos. Tus clientes la ven como cerrada."
                : "Acepta pedidos según tu horario."}
            </p>
          </div>
          <Toggle
            active={!paused}
            onToggle={setActive}
            disabled={saving || !published}
            label="Tienda activa"
          />
        </div>

        <p className="text-ate-2xs text-ate-text-hint m-0 mt-3">
          Pausa tu tienda si sales de vacaciones o no puedes atender pedidos: sigue visible y
          volverá a recibir pedidos al reactivarla.
        </p>
      </div>

      {!published && (
        <div className="flex items-start gap-2 rounded-ate-lg bg-ate-bg-badge border border-ate-border p-3 mt-4">
          <EyeOff size={16} className="text-ate-text-hint shrink-0 mt-0.5" />
          <p className="text-ate-xs text-ate-text-secondary m-0">
            {publicationPending
              ? "Tu tienda está en revisión. Cuando Aytencargo la publique aparecerá en la plataforma y podrá recibir pedidos."
              : "Tu tienda no está publicada: no aparece en la plataforma ni acepta pedidos. Solicita la activación desde el aviso superior."}
          </p>
        </div>
      )}
    </div>
  );
};

export default StorePage;
