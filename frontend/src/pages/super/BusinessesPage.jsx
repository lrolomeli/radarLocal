import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ExternalLink, ListOrdered, Plus, QrCode, Search, Store, X } from "lucide-react";
import { businessService } from "../../services/businessService.js";
import { useToast } from "../../contexts/ToastContext.jsx";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import ConfirmDialog from "../../ui/ConfirmDialog.jsx";
import EmptyState from "../../ui/EmptyState.jsx";
import BusinessLogo from "../../ui/BusinessLogo.jsx";
import BusinessStatusChips from "../../components/super/BusinessStatusChips.jsx";
import BusinessActionsModal from "../../components/super/BusinessActionsModal.jsx";
import QrShareCard from "../../components/super/QrShareCard.jsx";
import { BUSINESS_CATEGORIES, categoryLabel } from "../../utils/businessCategories.js";

const STATUS_FILTERS = [
  { value: "all", label: "Todos" },
  { value: "active", label: "Activos" },
  { value: "inactive", label: "Inactivos" },
  { value: "pending", label: "Solicitudes" },
  { value: "paused", label: "Pausados" },
];

const FULFILLMENT_FILTERS = [
  { value: "", label: "Todos" },
  { value: "direct", label: "Venta directa" },
  { value: "pickup", label: "Pickup" },
  { value: "exempt", label: "Sin límite de reputación" },
  { value: "independent", label: "Tienda independiente" },
];

const INDEPENDENT_STATUSES = ["requested", "approved", "suspended"];

const inputClass =
  "w-full h-10 px-3 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary outline-none focus:border-ate-border-strong";

const normalize = (value) =>
  String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const BusinessesPage = () => {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get("q") || "");
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [status, setStatus] = useState(() =>
    searchParams.get("view") === "pending" ? "pending" : "all"
  );
  const [category, setCategory] = useState("");
  const [fulfillment, setFulfillment] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const [toUnpublish, setToUnpublish] = useState(null);
  const [selectedBusiness, setSelectedBusiness] = useState(null);
  const [homeOrderMode, setHomeOrderMode] = useState(false);
  const [homeOrderSaving, setHomeOrderSaving] = useState(false);
  const [showQr, setShowQr] = useState(false);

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

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const pending = (businesses || []).filter((business) => business.publication_pending);
  const presentCategories = BUSINESS_CATEGORIES.filter((item) =>
    (businesses || []).some((business) => business.category === item.key)
  );
  const homeOrderBusinesses = useMemo(
    () =>
      [...(businesses || [])].sort(
        (a, b) => (a.home_position ?? 0) - (b.home_position ?? 0) || a.id - b.id
      ),
    [businesses]
  );

  const shownBusinesses = useMemo(() => {
    const term = normalize(debouncedSearch);
    return (businesses || []).filter((business) => {
      if (status === "active" && !business.active) return false;
      if (status === "inactive" && business.active) return false;
      if (status === "pending" && !business.publication_pending) return false;
      if (status === "paused" && !business.orders_paused) return false;
      if (category && business.category !== category) return false;
      if (fulfillment === "direct" && !business.direct_sales_enabled) return false;
      if (fulfillment === "pickup" && !business.pickup_enabled) return false;
      if (fulfillment === "exempt" && !business.reputation_exempt) return false;
      if (
        fulfillment === "independent" &&
        !INDEPENDENT_STATUSES.includes(business.self_fulfillment_status)
      ) {
        return false;
      }
      if (!term) return true;

      const address = business.address || {};
      const haystack = normalize(
        [
          business.name,
          business.slug,
          categoryLabel(business.category),
          business.creator_first_name,
          business.creator_last_name,
          business.creator_email,
          business.creator_phone,
          address.street,
          address.ext_num,
          address.int_num,
          address.colonia,
          address.city,
          address.zip,
        ]
          .filter(Boolean)
          .join(" ")
      );
      return haystack.includes(term);
    });
  }, [businesses, status, category, fulfillment, debouncedSearch]);

  const hasBusinesses = Boolean(businesses?.length);
  const hasMatches = shownBusinesses.length > 0;
  const emptyState = !hasBusinesses
    ? {
        title: "Aún no hay negocios registrados.",
        description: "Crea el primero desde el botón de abajo.",
      }
    : status === "pending" && !debouncedSearch && !category && !fulfillment
      ? {
          title: "No hay solicitudes de publicación.",
          description: "Las solicitudes nuevas aparecerán aquí.",
        }
      : {
          title: "Sin negocios que coincidan.",
          description: "Ajusta la búsqueda o los filtros.",
        };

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

  const toggleHomeHidden = async (business) => {
    const nextHidden = !business.home_hidden;
    try {
      await businessService.update(business.id, { home_hidden: nextHidden });
      queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
      queryClient.invalidateQueries({ queryKey: ["super", "businesses", business.id] });
      queryClient.invalidateQueries({ queryKey: ["storefront"] });
      push(nextHidden ? "Negocio oculto del home" : "Negocio visible en el home", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  const moveHomeBusiness = async (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= homeOrderBusinesses.length || homeOrderSaving) return;

    const next = [...homeOrderBusinesses];
    [next[index], next[target]] = [next[target], next[index]];
    const previous = queryClient.getQueryData(["super", "businesses"]);
    queryClient.setQueryData(
      ["super", "businesses"],
      next.map((business, position) => ({ ...business, home_position: position }))
    );
    setHomeOrderSaving(true);
    try {
      await businessService.reorderHome(next.map((business) => business.id));
      queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
      queryClient.invalidateQueries({ queryKey: ["storefront"] });
    } catch (err) {
      queryClient.setQueryData(["super", "businesses"], previous);
      push(err.message, "error");
    } finally {
      setHomeOrderSaving(false);
    }
  };

  if (homeOrderMode) {
    return (
      <div className="pb-24">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h2 className="text-ate-sm font-bold text-ate-text-primary m-0">Orden del home</h2>
            <p className="text-ate-2xs text-ate-text-hint m-0 mt-1">
              Usa las flechas para definir cómo aparecen los negocios en el home. Los ocultos
              conservan su posición.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setHomeOrderMode(false)}
            className="shrink-0 ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-2xs font-semibold px-3 py-2 inline-flex items-center gap-1"
          >
            <X size={14} /> Listo
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-16 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse"
              />
            ))}
          </div>
        ) : (
          <ul className="list-none p-0 m-0 space-y-2">
            {homeOrderBusinesses.map((business, index) => (
              <li
                key={business.id}
                className="flex items-center gap-2.5 rounded-ate-lg bg-ate-bg-card border border-ate-border p-3"
              >
                <span className="grid place-items-center w-7 h-7 shrink-0 rounded-full bg-ate-bg-badge text-ate-2xs font-bold text-ate-text-secondary">
                  {index + 1}
                </span>
                <BusinessLogo logo={business.logo} className="w-9 h-9 rounded-ate-md shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-ate-sm font-semibold text-ate-text-primary m-0 truncate">
                    {business.name}
                  </p>
                  <BusinessStatusChips business={business} className="mt-1" />
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => moveHomeBusiness(index, -1)}
                    disabled={index === 0 || homeOrderSaving}
                    aria-label={`Subir ${business.name}`}
                    className="grid place-items-center w-9 h-9 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary disabled:opacity-30"
                  >
                    <ArrowUp size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveHomeBusiness(index, 1)}
                    disabled={index === homeOrderBusinesses.length - 1 || homeOrderSaving}
                    aria-label={`Bajar ${business.name}`}
                    className="grid place-items-center w-9 h-9 rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary disabled:opacity-30"
                  >
                    <ArrowDown size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div className="pb-24">
      <div className="flex justify-end gap-1.5 mb-2">
        <button
          type="button"
          onClick={() => setShowQr(true)}
          className="ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-2xs font-semibold px-3 py-2 inline-flex items-center gap-1"
        >
          <QrCode size={14} /> Compartir alta
        </button>
        <button
          type="button"
          onClick={() => setHomeOrderMode(true)}
          className="ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card text-ate-text-primary text-ate-2xs font-semibold px-3 py-2 inline-flex items-center gap-1"
        >
          <ListOrdered size={14} /> Ordenar home
        </button>
      </div>

      <div className="relative mb-3">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ate-text-hint" />
        <input
          type="text"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar negocio, slug, solicitante o dirección…"
          aria-label="Buscar negocios"
          className="w-full h-11 pl-9 pr-9 rounded-ate-lg bg-ate-bg-input border border-ate-border text-ate-sm text-ate-text-primary placeholder:text-ate-text-hint outline-none focus:border-ate-border-strong"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            aria-label="Limpiar búsqueda"
            className="absolute right-2 top-1/2 -translate-y-1/2 grid place-items-center w-7 h-7 rounded-full bg-ate-bg-badge text-ate-text-secondary"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-3 -mb-1">
        {STATUS_FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setStatus(item.value)}
            className={`shrink-0 px-3 py-1.5 rounded-ate-pill text-ate-2xs font-semibold border ${
              status === item.value
                ? "bg-ate-ink text-white border-ate-black"
                : "bg-ate-bg-card border-ate-border text-ate-text-secondary"
            }`}
          >
            {item.label}
            {item.value === "pending" ? ` (${pending.length})` : ""}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 mb-4">
        <label className="block">
          <span className="block text-ate-3xs font-semibold uppercase tracking-wide text-ate-text-hint mb-1">
            Categoría
          </span>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className={inputClass}
          >
            <option value="">Todas</option>
            {presentCategories.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="block text-ate-3xs font-semibold uppercase tracking-wide text-ate-text-hint mb-1">
            Tipo
          </span>
          <select
            value={fulfillment}
            onChange={(event) => setFulfillment(event.target.value)}
            className={inputClass}
          >
            {FULFILLMENT_FILTERS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {!isLoading && hasMatches && (
        <p className="text-ate-2xs text-ate-text-hint mt-0 mb-2">
          {shownBusinesses.length} {shownBusinesses.length === 1 ? "negocio" : "negocios"}
        </p>
      )}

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
              className="relative min-w-0 overflow-hidden rounded-ate-lg bg-ate-bg-card border border-ate-border transition-colors hover:border-ate-border-strong"
            >
              <button
                type="button"
                onClick={() => setSelectedBusiness(b)}
                aria-label={`Gestionar ${b.name}`}
                className="absolute inset-0 z-0 w-full rounded-ate-lg border-none bg-transparent p-0 cursor-pointer"
              />
              <div className="relative z-10 flex min-w-0 items-center gap-2.5 p-4 pointer-events-none">
                <BusinessLogo logo={b.logo} className="w-10 h-10 rounded-ate-md shrink-0" />
                <span className="flex-1 min-w-0 truncate text-ate-sm font-semibold text-ate-text-primary">
                  {b.name}
                </span>
                <BusinessStatusChips business={b} className="max-w-full min-w-0" />
                {b.active ? (
                  <Link
                    to={`/${b.slug}`}
                    aria-label={`Ver catálogo de ${b.name}`}
                    className="pointer-events-auto shrink-0 inline-flex items-center justify-center gap-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card px-3 py-2 text-ate-2xs font-semibold text-ate-text-primary no-underline"
                  >
                    <ExternalLink size={12} />
                    <span className="hidden sm:inline">Ver catálogo</span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled
                    aria-label={`Catálogo no disponible para ${b.name}`}
                    className="shrink-0 inline-flex items-center justify-center gap-1 ue-touch-target rounded-ate-lg border border-ate-border bg-ate-bg-card px-3 py-2 text-ate-2xs font-semibold text-ate-text-primary opacity-40 cursor-not-allowed"
                  >
                    <ExternalLink size={12} />
                    <span className="hidden sm:inline">Ver catálogo</span>
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={Store}
          title={emptyState.title}
          description={emptyState.description}
        />
      )}

      <Link
        to="/super/negocios/nuevo"
        className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2.5rem)] max-w-[440px] ue-touch-target rounded-ate-lg bg-ate-ink text-white text-ate-sm font-bold inline-flex items-center justify-center gap-2 no-underline shadow-ate-modal"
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
          onToggleHomeHidden={toggleHomeHidden}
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

      <QrShareCard open={showQr} onClose={() => setShowQr(false)} />
    </div>
  );
};

export default BusinessesPage;