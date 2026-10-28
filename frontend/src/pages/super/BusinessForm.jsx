import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import { businessService } from "../../services/businessService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useBack } from "../../hooks/useBack.js";
import BusinessCreateForm from "../../shared/BusinessCreateForm.jsx";

const BusinessForm = () => {
  const navigate = useNavigate();
  const goBack = useBack("/super/negocios");
  const queryClient = useQueryClient();
  const { push } = useToast();

  const create = async (payload) => {
    await businessService.create(payload);
    queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });
    queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
    push("Negocio creado", "success");
    navigate("/super/negocios", { replace: true });
  };

  return (
    <div className="pb-24 lg:pb-10 lg:max-w-3xl">
      <button
        type="button"
        onClick={goBack}
        className="inline-flex items-center gap-1 text-ate-xs font-semibold text-ate-text-link bg-transparent border-none cursor-pointer p-0 mb-4"
      >
        <ChevronLeft size={16} /> Volver
      </button>

      <h2 className="text-ate-lg font-bold text-ate-text-primary mb-1">Nuevo negocio</h2>
      <p className="text-ate-xs text-ate-text-hint mb-4">
        En dos pasos registra nombre, URL, categoría y ubicación. Se publicará de inmediato;
        después puedes ajustar la marca, el horario, los envíos y el catálogo desde su panel.
      </p>

      <BusinessCreateForm onSubmit={create} />
    </div>
  );
};

export default BusinessForm;
