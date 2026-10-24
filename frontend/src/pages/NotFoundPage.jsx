import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { usePageMeta } from "../hooks/usePageMeta.js";
import EmptyState from "../ui/EmptyState.jsx";

const NotFoundPage = () => {
  usePageMeta({ title: "Página no encontrada", description: "La página que buscas no existe." });

  return (
    <main className="min-h-screen bg-ate-bg-page grid place-items-center px-6">
      <div className="w-full max-w-sm">
        <EmptyState
          icon={Compass}
          title="Página no encontrada"
          description="El enlace que abriste no existe o cambió de lugar."
          action={
            <Link
              to="/"
              className="inline-block rounded-ate-lg bg-ate-ink text-white text-ate-sm font-semibold px-4 ue-touch-target leading-[3rem] no-underline"
            >
              Volver al inicio
            </Link>
          }
        />
      </div>
    </main>
  );
};

export default NotFoundPage;
