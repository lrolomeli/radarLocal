import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Store } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";
import { businessService, uploadBusinessImages } from "../../services/businessService.js";
import BusinessCreateForm from "../../shared/BusinessCreateForm.jsx";

const pendingLabel = (business) =>
  business.active === false && Boolean(business.publication_requested_at);

const NewBusinessPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { businessRoles, refreshUser } = useAuth();
  const { push } = useToast();

  const pending = businessRoles.some(pendingLabel);

  const create = async (payload, files) => {
    const business = await businessService.createMine(payload);
    const warnings = await uploadBusinessImages(business.id, files);
    queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });
    queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
    await refreshUser();
    push(
      warnings.length
        ? "Solicitud enviada. Algunas imágenes no se pudieron subir; puedes intentarlo desde el panel."
        : "Solicitud enviada. Revisaremos tu negocio para publicarlo.",
      warnings.length ? "info" : "success",
      8000
    );
    navigate("/cuenta/negocios");
  };

  if (pending) {
    return (
      <main className="px-4 pt-4 pb-10 animate-fade-slide-up">
        <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-6 text-center">
          <Store size={30} className="mx-auto mb-3 text-ate-text-hint" />
          <h2 className="text-ate-lg font-bold text-ate-text-primary m-0">
            Ya tienes una solicitud pendiente
          </h2>
          <p className="text-ate-sm text-ate-text-secondary mt-2 mb-5">
            Solo puedes tener un negocio en revisión a la vez. Puedes completar sus datos desde
            tu panel o cancelar la solicitud para crear otra.
          </p>
          <Link
            to="/cuenta/negocios"
            className="ue-touch-target inline-flex items-center justify-center rounded-ate-lg bg-ate-black text-white text-ate-sm font-bold px-5 py-3 no-underline"
          >
            Ir a mis negocios
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="px-4 pt-4 pb-10 animate-fade-slide-up">
      <h2 className="text-ate-xl font-bold text-ate-text-primary m-0">Nuevo negocio</h2>
      <p className="text-ate-xs text-ate-text-hint mt-1 mb-4">
        Completa los datos. Con nombre y URL ya puedes enviar la solicitud; el negocio quedará en
        revisión hasta que Aytencargo lo publique.
      </p>

      <BusinessCreateForm
        submitLabel="Enviar solicitud de activación"
        savingLabel="Enviando solicitud…"
        onSubmit={create}
      />
    </main>
  );
};

export default NewBusinessPage;
