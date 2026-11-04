import { useEffect, useState } from "react";
import { NavLink, Navigate, Outlet, useParams, useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Store, ChevronDown, ChevronLeft, ChevronRight, ShoppingBag, Inbox, Menu, Clock, MapPin, UtensilsCrossed, EyeOff, MessageSquare } from "lucide-react";
import { adminService } from "../../services/adminService.js";
import { orderService } from "../../services/orderService.js";
import { orderRequestService } from "../../services/orderRequestService.js";
import { useBack } from "../../hooks/useBack.js";
import { useOrderEvents } from "../../hooks/useOrderEvents.js";
import { useChatUnread } from "../../hooks/useChatUnread.js";
import { useMobileMenu } from "../../contexts/MobileMenuContext.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";
import BusinessLogo from "../../ui/BusinessLogo.jsx";
import { usePageMeta } from "../../hooks/usePageMeta.js";

const TABS = [
  { to: "pedidos", label: "Pedidos", icon: Inbox },
  { to: "solicitudes", label: "Solicitudes", icon: MessageSquare },
  { to: "mensajes", label: "Mensajes", icon: MessageSquare },
  { to: "productos", label: "Productos", icon: ShoppingBag },
  { to: "menu", label: "Menú", icon: UtensilsCrossed },
  { to: "tienda", label: "Tienda", icon: Store },
  { to: "horarios", label: "Horarios", icon: Clock },
  { to: "ubicacion", label: "Ubicación", icon: MapPin },
];

const TABS_PER_PAGE = 3;

const AdminSkeleton = () => (
  <div className="min-h-screen bg-ate-bg-page p-4 space-y-3">
    <div className="h-14 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
    <div className="h-40 rounded-ate-lg bg-ate-bg-card border border-ate-border animate-skeleton-pulse" />
  </div>
);

const AdminLayout = () => {
  const { businessId } = useParams();
  const { pathname } = useLocation();
  const { openMenu } = useMobileMenu();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [tabPage, setTabPage] = useState(0);

  const tab = pathname.split("/")[3];
  const tabLabel = TABS.find((item) => item.to === tab)?.label;
  const pageCount = Math.ceil(TABS.length / TABS_PER_PAGE);
  const visibleTabs = TABS.slice(
    tabPage * TABS_PER_PAGE,
    tabPage * TABS_PER_PAGE + TABS_PER_PAGE
  );
  const ordersVisible = visibleTabs.some((item) => item.to === "pedidos");
  const requestsVisible = visibleTabs.some((item) => item.to === "solicitudes");
  const messagesVisible = visibleTabs.some((item) => item.to === "mensajes");
  const ordersTabPage = Math.floor(TABS.findIndex((item) => item.to === "pedidos") / TABS_PER_PAGE);
  const requestsTabPage = Math.floor(
    TABS.findIndex((item) => item.to === "solicitudes") / TABS_PER_PAGE
  );
  const messagesTabPage = Math.floor(
    TABS.findIndex((item) => item.to === "mensajes") / TABS_PER_PAGE
  );

  useEffect(() => {
    const index = TABS.findIndex((item) => item.to === tab);
    if (index >= 0) setTabPage(Math.floor(index / TABS_PER_PAGE));
  }, [tab]);

  usePageMeta({
    title: tabLabel || "Panel del negocio",
    description: "Administra tu negocio en Aytencargo.",
  });

  const goBack = useBack("/cuenta/negocios");

  const { data: businesses, isLoading, isFetching, isError, error } = useQuery({
    queryKey: ["admin", "businesses"],
    queryFn: () => adminService.listBusinesses(),
  });

  const business = businesses?.find((b) => b.id === Number(businessId));

  const { total: chatUnread } = useChatUnread({
    scope: "business",
    businessId: business?.id,
    enabled: Boolean(business?.id),
  });

  const { data: pendingStoreCount = 0 } = useQuery({
    queryKey: ["orders", "admin", business?.id, "pending-store-count"],
    queryFn: () => orderService.businessPendingStoreCount(business.id),
    enabled: Boolean(business?.id),
    select: (data) => Number(data?.count) || 0,
  });

  const { data: pendingRequestCount = 0 } = useQuery({
    queryKey: ["order-requests", "admin-pending", business?.id],
    queryFn: () => orderRequestService.businessPendingCount(business.id),
    enabled: Boolean(business?.id),
    select: (data) => Number(data?.count) || 0,
  });

  useOrderEvents({
    enabled: Boolean(business?.id) && !["pedidos", "solicitudes", "mensajes"].includes(tab),
  });

  const hasPendingLeft =
    (pendingStoreCount > 0 && !ordersVisible && ordersTabPage < tabPage) ||
    (pendingRequestCount > 0 && !requestsVisible && requestsTabPage < tabPage) ||
    (chatUnread > 0 && !messagesVisible && messagesTabPage < tabPage);
  const hasPendingRight =
    (pendingStoreCount > 0 && !ordersVisible && ordersTabPage > tabPage) ||
    (pendingRequestCount > 0 && !requestsVisible && requestsTabPage > tabPage) ||
    (chatUnread > 0 && !messagesVisible && messagesTabPage > tabPage);

  if (isLoading) {
    return <AdminSkeleton />;
  }

  if (isError) {
    return (
      <div className="min-h-screen grid place-items-center bg-ate-bg-page px-6 text-center">
        <p className="text-ate-sm text-ate-red">{error?.message || "No se pudieron cargar tus negocios"}</p>
      </div>
    );
  }

  if (!businesses?.length) {
    return (
      <div className="min-h-screen grid place-items-center bg-ate-bg-page px-8 text-center">
        <div>
          <Store size={32} className="mx-auto mb-3 text-ate-text-hint" />
          <p className="text-ate-sm text-ate-text-secondary m-0">
            Todavía no tienes negocios asignados. Pide a un administrador que te asigne uno.
          </p>
        </div>
      </div>
    );
  }

  if (!business) {
    if (isFetching) return <AdminSkeleton />;
    return <Navigate to={`/admin/${businesses[0].id}/pedidos`} replace />;
  }

  const publicationPending =
    business.active === false && Boolean(business.publication_requested_at);
  const showPublicationBanner = business.active === false && business.role !== "super";

  const requestPublication = async () => {
    setRequesting(true);
    try {
      await adminService.requestPublication(business.id);
      queryClient.invalidateQueries({ queryKey: ["admin", "businesses"] });
      queryClient.invalidateQueries({ queryKey: ["super", "businesses"] });
      push("Solicitud de activación enviada", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setRequesting(false);
    }
  };

  return (
    <div className="min-h-screen bg-ate-bg-page pb-8">
      <header className="sticky top-0 z-30 bg-ate-bg-card border-b border-ate-border px-4 pt-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={goBack}
            aria-label="Regresar"
            className="grid place-items-center w-9 h-9 shrink-0 rounded-full bg-ate-bg-badge border border-ate-border text-ate-text-primary"
          >
            <ChevronLeft size={20} />
          </button>
          <BusinessLogo
            logo={business.logo}
            className="w-10 h-10 rounded-ate-md"
            iconClassName="text-ate-text-hint"
          />
          <button
            type="button"
            onClick={() => businesses.length > 1 && setSwitcherOpen((v) => !v)}
            className="flex-1 min-w-0 text-left bg-transparent border-none p-0 cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <span className="text-ate-base font-bold text-ate-text-primary truncate">
                {business.name}
              </span>
              {businesses.length > 1 && <ChevronDown size={16} className="text-ate-text-hint shrink-0" />}
            </span>
            <span className="block text-ate-2xs text-ate-text-hint">/{business.slug}</span>
          </button>
          <button
            type="button"
            onClick={openMenu}
            aria-label="Abrir menú"
            className="ue-touch-target shrink-0 grid place-items-center rounded-full bg-ate-bg-badge text-ate-text-primary"
          >
            <Menu size={20} />
          </button>
        </div>

        {switcherOpen && businesses.length > 1 && (
          <ul className="list-none p-0 m-0 mt-3 border border-ate-border rounded-ate-lg overflow-hidden">
            {businesses.map((b) => (
              <li key={b.id} className="border-b border-ate-border last:border-b-0">
                <NavLink
                  to={`/admin/${b.id}/pedidos`}
                  replace
                  onClick={() => setSwitcherOpen(false)}
                  className={({ isActive }) =>
                    `block px-3 py-2.5 text-ate-sm no-underline ${
                      isActive || b.id === business.id
                        ? "bg-ate-bg-badge font-semibold text-ate-text-primary"
                        : "text-ate-text-secondary"
                    }`
                  }
                >
                  {b.name}
                </NavLink>
              </li>
            ))}
          </ul>
        )}

        <nav className="flex items-stretch gap-1.5 mt-3 -mb-px" aria-label="Secciones del negocio">
          {tabPage > 0 && (
            <button
              type="button"
              onClick={() => setTabPage((page) => Math.max(0, page - 1))}
              aria-label={
                hasPendingLeft
                  ? "Ver secciones anteriores, hay pedidos o solicitudes nuevas"
                  : "Ver secciones anteriores"
              }
              className="ue-touch-target grid w-11 shrink-0 place-items-center border-none bg-transparent p-0 text-ate-text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ate-border-strong"
            >
              <span className="relative inline-flex">
                <ChevronLeft size={20} />
                {hasPendingLeft && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-1.5 -top-1.5 h-2 w-2 rounded-full bg-ate-red ring-2 ring-ate-bg-card"
                  />
                )}
              </span>
            </button>
          )}

          <div className="flex flex-1 min-w-0">
            {visibleTabs.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={`/admin/${business.id}/${to}`}
                replace
                className={({ isActive }) =>
                  `flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 border-b-2 px-1 py-2 text-ate-2xs font-semibold no-underline whitespace-nowrap ${
                    isActive
                      ? "border-ate-black text-ate-text-primary"
                      : "border-transparent text-ate-text-hint"
                  }`
                }
              >
                <span className="relative inline-flex">
                  <Icon size={14} />
                  {to === "pedidos" && pendingStoreCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-1.5 -top-1.5 h-2 w-2 rounded-full bg-ate-red ring-2 ring-ate-bg-card"
                    />
                  )}
                  {to === "solicitudes" && pendingRequestCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-1.5 -top-1.5 h-2 w-2 rounded-full bg-ate-red ring-2 ring-ate-bg-card"
                    />
                  )}
                  {to === "mensajes" && chatUnread > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-1.5 -top-1.5 h-2 w-2 rounded-full bg-ate-red ring-2 ring-ate-bg-card"
                    />
                  )}
                </span>
                {label}
                {to === "pedidos" && pendingStoreCount > 0 && (
                  <span className="sr-only">, {pendingStoreCount} pedidos nuevos</span>
                )}
                {to === "solicitudes" && pendingRequestCount > 0 && (
                  <span className="sr-only">, {pendingRequestCount} solicitudes nuevas</span>
                )}
                {to === "mensajes" && chatUnread > 0 && (
                  <span className="sr-only">, {chatUnread} mensajes nuevos</span>
                )}
              </NavLink>
            ))}
          </div>

          {tabPage < pageCount - 1 && (
            <button
              type="button"
              onClick={() => setTabPage((page) => Math.min(pageCount - 1, page + 1))}
              aria-label="Ver más secciones"
              className="ue-touch-target grid w-11 shrink-0 place-items-center border-none bg-transparent p-0 text-ate-text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ate-border-strong"
            >
              <span className="relative inline-flex">
                <ChevronRight size={20} />
                {hasPendingRight && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-1.5 -top-1.5 h-2 w-2 rounded-full bg-ate-red ring-2 ring-ate-bg-card"
                  />
                )}
              </span>
            </button>
          )}
        </nav>
        <span className="sr-only" aria-live="polite">
          Página {tabPage + 1} de {pageCount}
        </span>
      </header>

      {showPublicationBanner && (
        <div className="mx-4 mt-4 flex items-start gap-2 rounded-ate-lg bg-ate-bg-card border border-ate-border p-3">
          {publicationPending ? (
            <Clock size={16} className="text-ate-amber shrink-0 mt-0.5" />
          ) : (
            <EyeOff size={16} className="text-ate-text-hint shrink-0 mt-0.5" />
          )}
          <div className="flex-1 min-w-0">
            <p className="text-ate-xs font-semibold text-ate-text-primary m-0">
              {publicationPending ? "Tu negocio está en revisión" : "Tu negocio no está publicado"}
            </p>
            <p className="text-ate-2xs text-ate-text-secondary m-0 mt-0.5">
              {publicationPending
                ? "Un administrador de Aytencargo lo revisará y publicará cuando esté listo."
                : "Completa sus datos y solicita la activación para que aparezca en la plataforma."}
            </p>
            {!publicationPending && (
              <button
                type="button"
                onClick={requestPublication}
                disabled={requesting}
                className="mt-2 rounded-ate-lg bg-ate-ink text-white text-ate-2xs font-semibold px-3 py-1.5 disabled:opacity-50"
              >
                {requesting ? "Enviando…" : "Solicitar activación"}
              </button>
            )}
          </div>
        </div>
      )}

      <main className="px-4 pt-4 animate-fade-slide-up">
        <Outlet context={{ business, businesses }} />
      </main>
    </div>
  );
};

export default AdminLayout;
