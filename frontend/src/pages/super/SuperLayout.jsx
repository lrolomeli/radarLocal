import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, Store, Ruler, Boxes, ShieldCheck, ShieldAlert, Inbox, Users, Lock, Menu, Settings, Ticket } from "lucide-react";
import { useBack } from "../../hooks/useBack.js";
import { useMobileMenu } from "../../contexts/MobileMenuContext.jsx";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { totpService } from "../../services/superUserService.js";

const TABS = [
  { to: "/super/ordenes", label: "Órdenes", icon: Inbox },
  { to: "/super/usuarios", label: "Usuarios", icon: Users },
  { to: "/super/seguridad", label: "Seguridad", icon: Lock },
  { to: "/super/negocios", label: "Negocios", icon: Store },
  { to: "/super/unidades", label: "Unidades", icon: Ruler },
  { to: "/super/catalogo", label: "Catálogo", icon: Boxes },
  { to: "/super/cupones", label: "Cupones", icon: Ticket },
  { to: "/super/ajustes", label: "Ajustes", icon: Settings },
];

const SuperLayout = () => {
  const { openMenu } = useMobileMenu();
  const { pathname } = useLocation();
  const goBack = useBack("/super/negocios");
  const section = pathname.split("/")[2];
  const sectionLabel = TABS.find((item) => item.to === `/super/${section}`)?.label;
  const { data: totp } = useQuery({
    queryKey: ["totp", "status"],
    queryFn: () => totpService.status(),
  });
  usePageMeta({
    title: sectionLabel || "Super admin",
    description: "Panel de administración de Aytencargo.",
  });
  return (
    <div className="min-h-screen bg-ate-bg-page pb-24">
      <header className="sticky top-0 z-20 bg-ate-bg-page border-b border-ate-border px-5 py-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={goBack}
            aria-label="Regresar"
            className="ue-touch-target grid place-items-center rounded-full bg-ate-bg-card border border-ate-border text-ate-text-primary"
          >
            <ChevronLeft size={24} />
          </button>
          <div className="flex items-center gap-2">
            <ShieldCheck size={20} className="text-ate-amber" />
            <h1 className="text-ate-lg font-bold text-ate-text-primary m-0">Super admin</h1>
          </div>
          <div className="flex-1" />
          <button
            type="button"
            onClick={openMenu}
            aria-label="Abrir menú"
            className="ue-touch-target shrink-0 grid place-items-center rounded-full bg-ate-bg-card border border-ate-border text-ate-text-primary"
          >
            <Menu size={20} />
          </button>
        </div>
        <nav className="flex gap-1 mt-4 overflow-x-auto">
          {TABS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              replace
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 px-3.5 py-2 rounded-ate-pill text-ate-xs font-semibold no-underline whitespace-nowrap transition-colors ${
                  isActive ? "bg-ate-ink text-white" : "bg-ate-bg-card text-ate-text-secondary border border-ate-border"
                }`
              }
            >
              <Icon size={14} /> {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="px-5 pt-5 animate-fade-slide-up">
        {totp && !totp.enabled && pathname !== "/super/seguridad" && (
          <div className="flex items-start gap-2 rounded-ate-lg bg-ate-amber-bg border border-ate-border p-3 mb-4">
            <ShieldAlert size={16} className="text-ate-amber shrink-0 mt-0.5" />
            <p className="text-ate-xs text-ate-text-secondary m-0">
              Tu login aún no tiene segundo factor.{" "}
              <Link to="/super/seguridad" className="text-ate-text-link font-semibold">
                Activa el TOTP
              </Link>
              .
            </p>
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
};

export default SuperLayout;