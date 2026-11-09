import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Store } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";
import { businessService } from "../../services/businessService.js";
import BusinessCreateForm from "../../shared/BusinessCreateForm.jsx";

const pendingLabel = (business) =>
  business.active === false && Boolean(business.publication_requested_at);

const NewBusinessPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { businessRoles, refreshUser } = useAuth();
  const { push } = useToast();

  const pending = businessRoles.some(pendingLabel);

  const create = async (payload) => {
    const business = await businessService.createMine(payload);
    queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });
    queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
    await refreshUser();
    push("¡Tu tienda ya está publicada! Agrega tus primeros productos.", "success", 8000);
    navigate(`/admin/${business.id}/productos`);
  };

  if (pending) {
    return (
      <main className="px-4 pt-4 pb-10 animate-fade-slide-up">
        <div className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-6 text-center">
          <Store size={28} className="mx-auto mb-3 text-ate-text-hint" />
          <h2 className="text-ate-lg font-bold text-ate-text-primary m-0">
            Ya tienes una solicitud pendiente
          </h2>
          <p className="text-ate-sm text-ate-text-secondary mt-2 mb-5">
            Solo puedes tener un negocio en revisión a la vez. Puedes completar sus datos desde
            tu panel o cancelar la solicitud para crear otra.
          </p>
          <Link
            to="/cuenta/negocios"
            className="ue-touch-target inline-flex items-center justify-center rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold px-5 py-3 no-underline"
          >
            Ir a mis negocios
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="px-4 pt-4 pb-10 animate-fade-slide-up">
      <h2 className="text-ate-xl font-bold text-ate-text-primary m-0">Crea tu tienda</h2>
      <p className="text-ate-xs text-ate-text-hint mt-1 mb-4">
        En dos pasos registra el nombre, la URL, la categoría y la ubicación. Tu tienda se publica
        al instante y comienza recibiendo pedidos para recoger en el local.
      </p>

      <BusinessCreateForm
        submitLabel="Crear mi tienda"
        savingLabel="Creando tienda…"
        onSubmit={create}
        requireTerms
      />
    </main>
  );
};

export default NewBusinessPage;
