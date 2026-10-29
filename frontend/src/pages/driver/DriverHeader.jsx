import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Power, Star } from "lucide-react";
import { driverService } from "../../services/driverService.js";
import { useToast } from "../../contexts/ToastContext.jsx";

const DriverHeader = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [saving, setSaving] = useState(false);

  const { data: profile } = useQuery({
    queryKey: ["driver", "me"],
    queryFn: () => driverService.me(),
  });

  const active = Boolean(profile?.is_available);
  const blocked = Boolean(profile?.blocked);

  const toggle = async () => {
    if (blocked || saving) return;
    setSaving(true);
    try {
      await driverService.setAvailability({ is_available: !active });
      queryClient.invalidateQueries({ queryKey: ["driver"] });
      push(active ? "Apagaste tu disponibilidad" : "Estás disponible para repartir", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <span
        className="inline-flex items-center gap-1 text-ate-sm font-bold text-ate-text-primary"
        aria-label={`Nivel ${profile?.reputation_level ?? 0}`}
      >
        <Star size={16} className="text-ate-amber fill-ate-amber" />
        {profile?.reputation_level ?? 0}
      </span>
      <button
        type="button"
        onClick={toggle}
        disabled={blocked || saving}
        aria-label={
          blocked
            ? "Bloqueado para recibir solicitudes"
            : active
            ? "Apagar disponibilidad"
            : "Encender disponibilidad"
        }
        aria-pressed={active}
        className={`ue-touch-target grid h-11 w-11 shrink-0 place-items-center rounded-ate-full text-white transition-colors disabled:opacity-60 ${
          active ? "bg-ate-green" : "bg-ate-red"
        }`}
      >
        <Power size={20} />
      </button>
    </div>
  );
};

export default DriverHeader;
