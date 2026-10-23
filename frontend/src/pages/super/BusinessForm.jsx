import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import { businessService, uploadBusinessImages } from "../../services/businessService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useBack } from "../../hooks/useBack.js";
import BusinessCreateForm from "../../shared/BusinessCreateForm.jsx";

const BusinessForm = () => {
  const navigate = useNavigate();
  const goBack = useBack("/super/negocios");
  const queryClient = useQueryClient();
  const { push } = useToast();

  const create = async (payload, files) => {
    const business = await businessService.create(payload);
    const warnings = await uploadBusinessImages(business.id, files);
    queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });
    queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
    push(
      warnings.length
        ? "Negocio creado. Algunas imágenes no se pudieron subir; puedes intentarlo desde el panel."
        : "Negocio creado",
      warnings.length ? "info" : "success",
      warnings.length ? 8000 : undefined
    );
    navigate("/super/negocios", { replace: true });
  };

  return (
    <div className="pb-24">
      <button
        type="button"
        onClick={goBack}
        className="inline-flex items-center gap-1 text-ate-xs font-semibold text-ate-text-link bg-transparent border-none cursor-pointer p-0 mb-4"
      >
        <ChevronLeft size={16} /> Volver
      </button>

      <h2 className="text-ate-lg font-bold text-ate-text-primary mb-1">Nuevo negocio</h2>
      <p className="text-ate-xs text-ate-text-hint mb-4">
        Completa los datos del negocio. Se publicará de inmediato; después puedes ajustar el
        catálogo y la configuración desde su panel.
      </p>

      <BusinessCreateForm onSubmit={create} />
    </div>
  );
};

export default BusinessForm;
