import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Truck, CheckCircle2 } from "lucide-react";
import { driverService } from "../../services/driverService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import Toggle from "../../ui/Toggle.jsx";

const DriverHeader = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();

  const { data: profile } = useQuery({
    queryKey: ["driver", "me"],
    queryFn: () => driverService.me(),
  });

  const toggle = async (value) => {
    try {
      await driverService.setAvailability({ is_available: value });
      queryClient.invalidateQueries({ queryKey: ["driver"] });
      push(value ? "Estás disponible para repartir" : "Ya no recibirás pedidos", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  return (
    <div className="flex items-center gap-2">
      <span className="inline-flex items-center gap-1 text-ate-2xs font-semibold text-ate-text-secondary">
        {profile?.is_available ? (
          <CheckCircle2 size={13} className="text-ate-green" />
        ) : (
          <Truck size={13} className="text-ate-text-hint" />
        )}
        {profile?.is_available ? "Disponible" : "No disponible"}
      </span>
      <Toggle
        active={Boolean(profile?.is_available)}
        onToggle={toggle}
        label="Disponibilidad para repartir"
      />
    </div>
  );
};

export default DriverHeader;
