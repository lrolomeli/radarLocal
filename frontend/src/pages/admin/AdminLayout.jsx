import { useState } from "react";
import { NavLink, Navigate, Outlet, useParams, useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Store, ChevronDown, ChevronLeft, ShoppingBag, ListOrdered, ArrowUpDown, Palette, Wand2, Inbox, Menu, Clock, MapPin, Link2, Truck, EyeOff } from "lucide-react";
import { adminService } from "../../services/adminService.js";
import { useBack } from "../../hooks/useBack.js";
import { useMobileMenu } from "../../contexts/MobileMenuContext.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";
import BusinessLogo from "../../ui/BusinessLogo.jsx";
import { usePageMeta } from "../../hooks/usePageMeta.js";

const TABS = [
  { to: "productos", label: "Productos", icon: ShoppingBag },
  { to: "lista", label: "Lista", icon: ListOrdered },
  { to: "orden", label: "Orden", icon: ArrowUpDown },
  { to: "ordenes", label: "Pedidos", icon: Inbox },
  { to: "tienda", label: "Tienda", icon: Store },
  { to: "importar", label: "Importar", icon: Wand2 },
  { to: "marca", label: "Marca", icon: Palette },
  { to: "horarios", label: "Horarios", icon: Clock },
  { to: "ubicacion", label: "Ubicación", icon: MapPin },
  { to: "url", label: "URL", icon: Link2 },
  { to: "envios", label: "Envíos", icon: Truck },
];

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

  const tab = pathname.split("/")[3];
  const tabLabel = TABS.find((item) => item.to === tab)?.label;
  usePageMeta({
    title: tabLabel || "Panel del negocio",
    description: "Administra tu negocio en Aytencargo.",
  });

  const goBack = useBack("/cuenta/negocios");

  const { data: businesses, isLoading, isFetching, isError, error } = useQuery({
    queryKey: ["admin", "businesses"],
    queryFn: () => adminService.listBusinesses(),
  });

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

  const business = businesses.find((b) => b.id === Number(businessId));
  if (!business) {
    if (isFetching) return <AdminSkeleton />;
    return <Navigate to={`/admin/${businesses[0].id}/productos`} replace />;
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
                  to={`/admin/${b.id}/productos`}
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

        <nav className="flex gap-1 mt-3 -mb-px overflow-x-auto">
          {TABS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={`/admin/${business.id}/${to}`}
              replace
              className={({ isActive }) =>
                `flex items-center gap-1.5 px-3 py-2.5 text-ate-xs font-semibold no-underline border-b-2 whitespace-nowrap ${
                  isActive
                    ? "border-ate-black text-ate-text-primary"
                    : "border-transparent text-ate-text-hint"
                }`
              }
            >
              <Icon size={14} /> {label}
            </NavLink>
          ))}
        </nav>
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
