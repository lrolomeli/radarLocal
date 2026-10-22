import { useState } from "react";
import { NavLink, Navigate, Outlet, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Store, ChevronDown, ChevronLeft, ShoppingBag, ListOrdered, ArrowUpDown, Palette, Wand2, Inbox, Menu, Clock, MapPin, Link2, Truck } from "lucide-react";
import { adminService } from "../../services/adminService.js";
import { useMobileMenu } from "../../contexts/MobileMenuContext.jsx";
import BusinessLogo from "../../ui/BusinessLogo.jsx";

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
  const navigate = useNavigate();
  const { openMenu } = useMobileMenu();
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const goBack = () => navigate("/cuenta/negocios");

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
              className={({ isActive }) =>
                `flex items-center gap-1.5 px-3 py-2.5 text-ate-xs font-semibold no-underline border-b-2 whitespace-nowrap ${
                  isActive
                    ? "border-ate-black text-ate-text-primary"
                    : "border-transparent text-ate-text-hint"
                }`
              }
            >
              <Icon size={15} /> {label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="px-4 pt-4 animate-fade-slide-up">
        <Outlet context={{ business, businesses }} />
      </main>
    </div>
  );
};

export default AdminLayout;
