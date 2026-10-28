import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, MapPin, Store, ShoppingBag, ShieldCheck, Eye, EyeOff, UserRound } from "lucide-react";
import { businessService } from "../../services/businessService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import ConfirmDialog from "../../ui/ConfirmDialog.jsx";
import EmptyState from "../../ui/EmptyState.jsx";import BusinessLogo from "../../ui/BusinessLogo.jsx";

const BusinessesPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [searchParams] = useSearchParams();
  const [view, setView] = useState(() =>
    searchParams.get("view") === "pending" ? "pending" : "all"
  );
  const [toDelete, setToDelete] = useState(null);
  const [toUnpublish, setToUnpublish] = useState(null);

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
            <li key={b.id} className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-4 flex gap-3">
              <BusinessLogo logo={b.logo} className="w-10 h-10 rounded-ate-md" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-ate-sm font-semibold text-ate-text-primary truncate">{b.name}</span>
                  <span
                    className={`text-ate-2xs font-semibold rounded-ate-pill px-2 py-0.5 border ${
                      b.active
                        ? "text-ate-green border-ate-green/40"
                        : "text-ate-text-hint border-ate-border"
                    }`}
                  >
                    {b.active ? "Activo" : "Inactivo"}
                  </span>
                  {b.publication_pending && (
                    <span className="text-ate-2xs font-semibold rounded-ate-pill px-2 py-0.5 border text-ate-amber border-ate-amber/40">
                      Por publicar
                    </span>
                  )}
                  {b.orders_paused && (
                    <span className="text-ate-2xs font-semibold rounded-ate-pill px-2 py-0.5 border text-ate-amber border-ate-amber/40">
                      Pausado
                    </span>
                  )}
                  {b.reputation_exempt && (
                    <span className="text-ate-2xs font-semibold rounded-ate-pill px-2 py-0.5 border text-ate-amber border-ate-amber/40">
                      Sin límite
                    </span>
                  )}
                  {b.direct_sales_enabled && (
                    <span className="text-ate-2xs font-semibold rounded-ate-pill px-2 py-0.5 border text-ate-text-link border-ate-text-link/40">
                      Venta directa
                    </span>
                  )}
                </div>
                <p className="text-ate-xs text-ate-text-hint m-0 mt-0.5">
                  /{b.slug} · {b.products_count} productos · radio {b.delivery_max_distance_km} km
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
                <div className="flex flex-wrap gap-3 mt-2.5">
                  <Link
                    to={`/admin/${b.id}/productos`}
                    className="inline-flex items-center gap-1 text-ate-xs font-semibold text-ate-text-secondary no-underline"
                  >
                    <ShoppingBag size={14} /> Catálogo
                  </Link>
                  {b.active && (
                    <Link
                      to={`/${b.slug}`}
                      className="inline-flex items-center gap-1 text-ate-xs font-semibold text-ate-text-secondary no-underline"
                    >
                      <MapPin size={14} /> Ver página
                    </Link>
                  )}
                  {b.active ? (
                    <button
                      type="button"
                      onClick={() => setToUnpublish(b)}
                      className="inline-flex items-center gap-1 text-ate-xs font-semibold text-ate-amber bg-transparent border-none cursor-pointer p-0"
                    >
                      <EyeOff size={14} /> Despublicar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => togglePublish(b)}
                      className="inline-flex items-center gap-1 text-ate-xs font-semibold text-ate-text-secondary bg-transparent border-none cursor-pointer p-0"
                    >
                      <Eye size={14} /> Publicar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleExempt(b)}
                    className={`inline-flex items-center gap-1 text-ate-xs font-semibold bg-transparent border-none cursor-pointer p-0 ${
                      b.reputation_exempt ? "text-ate-amber" : "text-ate-text-secondary"
                    }`}
                  >
                    <ShieldCheck size={14} />
                    {b.reputation_exempt ? "Quitar exención" : "Sin límite de reputación"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setToDelete(b)}
                    className="inline-flex items-center gap-1 text-ate-xs font-semibold text-ate-red bg-transparent border-none cursor-pointer p-0"
                  >
                    <Trash2 size={14} /> Eliminar
                  </button>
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