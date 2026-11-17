import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Clock, Plus, Search, Store, Trash2 } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";
import { adminService } from "../../services/adminService.js";
import BusinessLogo from "../../ui/BusinessLogo.jsx";
import EmptyState from "../../ui/EmptyState.jsx";
import ConfirmDialog from "../../ui/ConfirmDialog.jsx";

const roleLabel = (role) => (role === "super" ? "Super admin" : "Admin");

const statusOf = (business) => {
  if (business.active) {
    return business.orders_paused
      ? { label: "Pausada", tone: "text-ate-amber border-ate-amber/40" }
      : { label: "Publicada", tone: "text-ate-green border-ate-green/40" };
  }
  if (business.published_at) {
    return { label: "Despublicada", tone: "text-ate-text-hint border-ate-border" };
  }
  return { label: "Borrador", tone: "text-ate-text-hint border-ate-border" };
};

const MyBusinessesPage = () => {
  const queryClient = useQueryClient();
  const { user, refreshUser } = useAuth();
  const { push } = useToast();
  const [search, setSearch] = useState("");
  const [toCancel, setToCancel] = useState(null);

  const { data: businesses, isLoading } = useQuery({
    queryKey: ["admin", "businesses", "mine"],
    queryFn: () => adminService.listBusinesses(true),
  });

  const pending = (businesses || []).find(
    (business) => business.active === false && business.publication_requested_at
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const rows = businesses || [];
    if (!term) return rows;
    return rows.filter(
      (business) =>
        business.name.toLowerCase().includes(term) || business.slug.toLowerCase().includes(term)
    );
  }, [businesses, search]);

  const cancelRequest = async () => {
    const business = toCancel;
    setToCancel(null);
    if (!business) return;
    try {
      await adminService.cancelBusiness(business.id);
      await refreshUser();
      queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });
      queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
      push("Solicitud cancelada", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  return (
    <main className="px-4 pt-4 pb-24 animate-fade-slide-up">
      <div className="relative mb-4">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ate-text-hint" />
        <input
          className="w-full h-12 pl-9 pr-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint focus:outline-none focus:border-ate-border-strong"
          placeholder="Buscar negocio…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      <p className="text-ate-2xs text-ate-text-hint mb-4">
        ¿Quieres que te contactemos?{" "}
        <Link to="/negocios/registro" className="font-semibold text-ate-text-link">
          Solicita el alta asistida
        </Link>
        .
      </p>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="h-20 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
            />
          ))}
        </div>
      ) : filtered.length ? (
        <ul className="list-none p-0 m-0 space-y-3">
          {filtered.map((business) => {
            const status = statusOf(business);
            const canCancel = business.active === false && business.created_by === user?.uid;
            return (
              <li
                key={business.id}
                className="rounded-ate-lg bg-ate-bg-card border border-ate-border p-3"
              >
                <Link
                  to={`/admin/${business.id}/pedidos`}
                  className="flex items-center gap-3 no-underline"
                >
                  <BusinessLogo logo={business.logo} className="w-11 h-11 rounded-ate-md" />
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="block text-ate-sm font-semibold text-ate-text-primary truncate">
                        {business.name}
                      </span>
                      <span
                        className={`shrink-0 rounded-ate-pill border px-1.5 py-0.5 text-ate-3xs font-semibold ${status.tone}`}
                      >
                        {status.label}
                      </span>
                    </span>
                    <span className="block text-ate-2xs text-ate-text-hint truncate">
                      /{business.slug} · {roleLabel(business.role)}
                    </span>
                  </span>
                  <ChevronRight size={18} className="text-ate-text-hint shrink-0" />
                </Link>

                {canCancel && (
                  <div className="flex justify-end mt-2 pt-2 border-t border-ate-border">
                    <button
                      type="button"
                      onClick={() => setToCancel(business)}
                      className="inline-flex items-center gap-1 text-ate-xs font-semibold text-ate-red bg-transparent border-none cursor-pointer p-1"
                    >
                      <Trash2 size={14} /> Cancelar solicitud
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          icon={Store}
          title={search ? "Sin resultados." : "Todavía no tienes negocios."}
          description={search ? "Prueba con otro nombre." : "Crea el primero y empieza a vender."}
        />
      )}

      {pending ? (
        <div className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 w-[calc(100%-2.5rem)] max-w-[440px] rounded-ate-lg bg-ate-bg-card border border-ate-border p-3 flex items-start gap-2">
          <Clock size={16} className="text-ate-amber shrink-0 mt-0.5" />
          <p className="text-ate-2xs text-ate-text-secondary m-0">
            Tu negocio <strong>{pending.name}</strong> está pendiente de publicación. Podrás crear
            otro cuando se publique o canceles la solicitud.
          </p>
        </div>
      ) : (
        <Link
          to="/cuenta/negocios/nuevo"
          className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 w-[calc(100%-2.5rem)] max-w-[440px] ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold inline-flex items-center justify-center gap-2 no-underline shadow-ate-modal py-3"
        >
          <Plus size={18} /> Crear tienda
        </Link>
      )}

      <ConfirmDialog
        open={Boolean(toCancel)}
        title="Cancelar solicitud"
        message={`¿Cancelar la solicitud de "${toCancel?.name}"? Se eliminará el negocio y podrás crear otro.`}
        confirmLabel="Cancelar solicitud"
        cancelLabel="Volver"
        destructive
        onConfirm={cancelRequest}
        onCancel={() => setToCancel(null)}
      />
    </main>
  );
};

export default MyBusinessesPage;
