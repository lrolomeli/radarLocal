import { NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, Truck, Bell, Route, History, Navigation, Menu, Star, PackageOpen } from "lucide-react";
import DriverHeader from "./DriverHeader.jsx";
import { useBack } from "../../hooks/useBack.js";
import { useMobileMenu } from "../../contexts/MobileMenuContext.jsx";
import { driverService } from "../../services/driverService.js";
import { usePageMeta } from "../../hooks/usePageMeta.js";

const TABS = [
  { to: "/repartidor/solicitudes", label: "Solicitudes", icon: Bell },
  { to: "/repartidor/activo", label: "Mi entrega", icon: Route },
  { to: "/repartidor/devoluciones", label: "Devoluciones", icon: PackageOpen },
  { to: "/repartidor/historial", label: "Historial", icon: History },
  { to: "/repartidor/zona", label: "Mi zona", icon: Navigation },
  { to: "/repartidor/reputacion", label: "Reputación", icon: Star },
];

const DriverLayout = () => {
  const { openMenu } = useMobileMenu();
  const { pathname } = useLocation();
  const goBack = useBack();
  const section = pathname.split("/")[2];
  const sectionLabel = TABS.find((item) => item.to === `/repartidor/${section}`)?.label;
  usePageMeta({
    title: sectionLabel || "Panel del repartidor",
    description: "Gestiona tus entregas en Aytencargo.",
  });
  const { data: activeOrders } = useQuery({
    queryKey: ["driver", "active"],
    queryFn: () => driverService.active(),
  });
  const { data: requests } = useQuery({
    queryKey: ["driver", "requests"],
    queryFn: () => driverService.requests(),
    refetchInterval: 15000,
  });
  const activeCount = activeOrders?.length || 0;
  const requestCount = requests?.length || 0;

  return (
    <div className="min-h-screen bg-ate-bg-page pb-24">
      <header className="sticky top-0 z-30 bg-ate-bg-page border-b border-ate-border px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={goBack}
            aria-label="Regresar"
            className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-card border border-ate-border text-ate-text-primary"
          >
            <ChevronLeft size={20} />
          </button>
          <div className="flex items-center gap-2 text-ate-black">
            <Truck size={18} />
            <span className="font-bold text-ate-sm">Repartidor</span>
          </div>
          <div className="flex-1" />
          <DriverHeader />
          <button
            type="button"
            onClick={openMenu}
            aria-label="Abrir menú"
            className="ue-touch-target shrink-0 grid place-items-center rounded-full bg-ate-bg-card border border-ate-border text-ate-text-primary"
          >
            <Menu size={20} />
          </button>
        </div>

        <nav className="flex gap-1 mt-3 -mb-px overflow-x-auto">
          {TABS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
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
              {label === "Solicitudes" && requestCount > 0 && (
                <span className="min-w-5 rounded-ate-pill bg-ate-red px-1.5 py-0.5 text-center text-ate-3xs font-bold text-white">
                  {requestCount}
                </span>
              )}
              {label === "Mi entrega" && activeCount > 0 && (
                <span className="rounded-ate-pill px-1.5 py-0.5 text-ate-3xs font-bold bg-ate-amber-bg text-ate-amber">
                  {activeCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="px-4 pt-4 animate-fade-slide-up">
        <Outlet />
      </main>
    </div>
  );
};

export const DriverIndex = () => <Navigate to="/repartidor/solicitudes" replace />;

export default DriverLayout;
