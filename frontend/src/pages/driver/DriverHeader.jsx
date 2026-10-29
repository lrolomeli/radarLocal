import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Power, Star } from "lucide-react";
import { driverService } from "../../services/driverService.js";
import { driverLevelTier } from "../../utils/driverLevel.js";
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
  const level = profile?.level ?? 0;
  const tier = driverLevelTier(level);

  const toggle = async () => {
    if (saving) return;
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
        aria-label={`Nivel ${level}${tier ? `, rango ${tier.label}` : ""}`}
      >
        <Star
          size={16}
          className={`${tier ? tier.textClass : "text-ate-amber"} fill-current`}
        />
        <span className={tier ? tier.textClass : ""}>{level}</span>
      </span>
      <button
        type="button"
        onClick={toggle}
        disabled={saving}
        aria-label={active ? "Apagar disponibilidad" : "Encender disponibilidad"}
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
