import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Plus, Store, UserRound } from "lucide-react";
import { businessService } from "../../services/businessService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import ConfirmDialog from "../../ui/ConfirmDialog.jsx";
import EmptyState from "../../ui/EmptyState.jsx";
import BusinessLogo from "../../ui/BusinessLogo.jsx";
import BusinessStatusChips from "../../components/super/BusinessStatusChips.jsx";
import BusinessActionsModal from "../../components/super/BusinessActionsModal.jsx";

const BusinessesPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [searchParams] = useSearchParams();
  const [view, setView] = useState(() =>
    searchParams.get("view") === "pending" ? "pending" : "all"
  );
  const [toDelete, setToDelete] = useState(null);
  const [toUnpublish, setToUnpublish] = useState(null);
  const [selectedBusiness, setSelectedBusiness] = useState(null);

  const { data: businesses, isLoading } = useQuery({
    queryKey: ["super", "businesses"],
    queryFn: () => businessService.list(),
  });

  useOrderEvents({
    onEvent: (event, payload) => {
      if (event === "business_request") {
        queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
        const name = payload?.business?.name;
        push(`Nueva solicitud de negocio${name ? `: ${name}` : ""}`, "info", 6000);
      }
      if (event === "business_self_fulfillment_requested") {
        queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
        const name = payload?.business?.name;
        push(`Nueva solicitud de tienda independiente${name ? `: ${name}` : ""}`, "info", 6000);
      }
    },
  });

  const pending = (businesses || []).filter((business) => business.publication_pending);
  const shownBusinesses = view === "pending" ? pending : businesses || [];

  const handleDelete = async () => {
    const id = toDelete?.id;
    setToDelete(null);
    try {
      await businessService.remove(id);
      queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
      push("Negocio eliminado", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  const togglePublish = async (business) => {
    const publishing = !business.active;
    try {
      await businessService.update(business.id, { active: publishing });
      queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
      push(publishing ? "Negocio publicado" : "Negocio despublicado", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  const toggleExempt = async (business) => {
    try {
      await businessService.update(business.id, { reputation_exempt: !business.reputation_exempt });
      queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
      push(
        business.reputation_exempt
          ? "Límite de reputación reactivado"
          : "Negocio autorizado sin límite de reputación",
        "success"
      );
    } catch (err) {
      push(err.message, "error");
    }
  };

  const togglePaused = async (business) => {
    const nextPaused = !business.orders_paused;
    try {
      await businessService.update(business.id, { orders_paused: nextPaused });
      queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
      push(
        nextPaused ? "Pedidos pausados" : "Pedidos reanudados",
        "success"
      );
    } catch (err) {
      push(err.message, "error");
    }
  };

  return (
    <div className="pb-20 lg:pb-10">
      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setView("all")}
          className={`rounded-ate-pill px-3 py-1.5 text-ate-2xs font-semibold border ${
            view === "all"
              ? "bg-ate-ink text-white border-ate-black"
              : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
          }`}
        >
          Todos
        </button>
        <button
          type="button"
          onClick={() => setView("pending")}
          className={`rounded-ate-pill px-3 py-1.5 text-ate-2xs font-semibold border ${
            view === "pending"
              ? "bg-ate-ink text-white border-ate-black"
              : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
          }`}
        >
          Solicitudes ({pending.length})
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
          ))}
        </div>
      ) : shownBusinesses.length ? (
        <ul className="list-none p-0 m-0 grid gap-3 xl:grid-cols-2 2xl:grid-cols-3">
          {shownBusinesses.map((b) => (
            <li
              key={b.id}
              className="relative rounded-ate-lg bg-ate-bg-card border border-ate-border transition-colors hover:border-ate-border-strong"
            >
              <button
                type="button"
                onClick={() => setSelectedBusiness(b)}
                aria-label={`Gestionar ${b.name}`}
                className="absolute inset-0 z-0 w-full rounded-ate-lg border-none bg-transparent p-0 cursor-pointer"
              />
              <div className="relative z-10 flex gap-3 p-4 pointer-events-none">
                {b.active ? (
                  <Link
                    to={`/${b.slug}`}
                    aria-label={`Ver página de ${b.name}`}
                    className="shrink-0 pointer-events-auto"
                  >
                    <BusinessLogo logo={b.logo} className="w-10 h-10 rounded-ate-md" />
                  </Link>
                ) : (
                  <BusinessLogo logo={b.logo} className="w-10 h-10 rounded-ate-md shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      {b.active ? (
                        <Link
                          to={`/${b.slug}`}
                          className="pointer-events-auto inline-block max-w-full truncate text-ate-sm font-semibold text-ate-text-primary no-underline"
                        >
                          {b.name}
                        </Link>
                      ) : (
                        <span className="block truncate text-ate-sm font-semibold text-ate-text-primary">
                          {b.name}
                        </span>
                      )}
                      <BusinessStatusChips business={b} className="mt-1" />
                    </div>
                    <ChevronRight size={16} className="mt-1 shrink-0 text-ate-text-hint" />
                  </div>
                  <p className="text-ate-xs text-ate-text-hint m-0 mt-1">
                    /{b.slug} · {b.products_count} productos
                  </p>
                  {b.publication_pending && (
                    <p className="text-ate-2xs text-ate-text-secondary m-0 mt-1 inline-flex items-center gap-1">
                      <UserRound size={12} />
                      {[b.creator_first_name, b.creator_last_name].filter(Boolean).join(" ") ||
                        b.creator_email ||
                        b.creator_phone ||
                        "Solicitante"}
                      {b.publication_requested_at
                        ? ` · ${new Intl.DateTimeFormat("es-MX", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          }).format(new Date(b.publication_requested_at))}`
                        : ""}
                    </p>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={Store}
          title={
            view === "pending"
              ? "No hay solicitudes de publicación."
              : "Aún no hay negocios registrados."
          }
          description={
            view === "pending"
              ? "Las solicitudes nuevas aparecerán aquí."
              : "Crea el primero desde el botón de abajo."
          }
        />
      )}

      <Link
        to="/super/negocios/nuevo"
        className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 w-[calc(100%-2.5rem)] max-w-[440px] ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold inline-flex items-center justify-center gap-2 no-underline shadow-ate-modal"
      >
        <Plus size={18} /> Nuevo negocio
      </Link>

      {selectedBusiness && (
        <BusinessActionsModal
          business={selectedBusiness}
          onClose={() => setSelectedBusiness(null)}
          onTogglePublish={togglePublish}
          onRequestUnpublish={(business) => {
            setSelectedBusiness(null);
            setToUnpublish(business);
          }}
          onTogglePaused={togglePaused}
          onToggleExempt={toggleExempt}
          onRequestDelete={(business) => {
            setSelectedBusiness(null);
            setToDelete(business);
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Eliminar negocio"
        message={`¿Eliminar "${toDelete?.name}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(toUnpublish)}
        title="Despublicar negocio"
        message={`¿Despublicar "${toUnpublish?.name}"? Dejará de aparecer en la plataforma y su página pública no estará disponible.`}
        confirmLabel="Despublicar"
        destructive
        onConfirm={() => {
          const business = toUnpublish;
          setToUnpublish(null);
          togglePublish(business);
        }}
        onCancel={() => setToUnpublish(null)}
      />
    </div>
  );
};

export default BusinessesPage;