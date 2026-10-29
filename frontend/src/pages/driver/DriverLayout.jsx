import { useEffect, useState } from "react";
import { NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Truck, Bell, Route, History, Navigation, Menu, Calculator, PackageOpen } from "lucide-react";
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
  { to: "/repartidor/zona", label: "Ubicación", icon: Navigation },
  { to: "/repartidor/precio-envio", label: "Precio de envío", icon: Calculator },
];

const TABS_PER_PAGE = 3;

const DriverLayout = () => {
  const { openMenu } = useMobileMenu();
  const { pathname } = useLocation();
  const goBack = useBack();
  const [tabPage, setTabPage] = useState(0);
  const section = pathname.split("/")[2];
  const sectionLabel = TABS.find((item) => item.to === `/repartidor/${section}`)?.label;
  const pageCount = Math.ceil(TABS.length / TABS_PER_PAGE);
  const visibleTabs = TABS.slice(
    tabPage * TABS_PER_PAGE,
    tabPage * TABS_PER_PAGE + TABS_PER_PAGE
  );
  const requestsVisible = visibleTabs.some((item) => item.to === "/repartidor/solicitudes");

  useEffect(() => {
    const index = TABS.findIndex((item) => item.to === `/repartidor/${section}`);
    if (index >= 0) setTabPage(Math.floor(index / TABS_PER_PAGE));
  }, [section]);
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

        <nav className="flex items-stretch gap-1.5 mt-3 -mb-px" aria-label="Secciones del repartidor">
          {tabPage > 0 && (
            <button
              type="button"
              onClick={() => setTabPage((page) => Math.max(0, page - 1))}
              aria-label={
                requestCount > 0 && !requestsVisible
                  ? `Ver secciones anteriores, hay ${requestCount} solicitudes`
                  : "Ver secciones anteriores"
              }
              className="ue-touch-target grid w-11 shrink-0 place-items-center border-none bg-transparent p-0 text-ate-text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ate-border-strong"
            >
              <span className="relative inline-flex">
                <ChevronLeft size={20} />
                {requestCount > 0 && !requestsVisible && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-1.5 -top-1.5 h-2 w-2 rounded-full bg-ate-red ring-2 ring-ate-bg-page"
                  />
                )}
              </span>
            </button>
          )}

          <div className="flex flex-1 min-w-0">
            {visibleTabs.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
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
                  {to === "/repartidor/solicitudes" && requestCount > 0 && (
                    <span className="absolute -right-2 -top-2 min-w-4 rounded-ate-pill bg-ate-red px-1 text-center text-ate-3xs font-bold leading-4 text-white">
                      {requestCount}
                    </span>
                  )}
                  {to === "/repartidor/activo" && activeCount > 0 && (
                    <span className="absolute -right-2 -top-2 min-w-4 rounded-ate-pill bg-ate-amber px-1 text-center text-ate-3xs font-bold leading-4 text-white">
                      {activeCount}
                    </span>
                  )}
                </span>
                {label}
                {to === "/repartidor/solicitudes" && requestCount > 0 && (
                  <span className="sr-only">, {requestCount} solicitudes pendientes</span>
                )}
                {to === "/repartidor/activo" && activeCount > 0 && (
                  <span className="sr-only">, {activeCount} entregas activas</span>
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
              <ChevronRight size={20} />
            </button>
          )}
        </nav>
        <span className="sr-only" aria-live="polite">
          Página {tabPage + 1} de {pageCount}
        </span>
      </header>

      <main className="px-4 pt-4 animate-fade-slide-up">
        <Outlet />
      </main>
    </div>
  );
};

export const DriverIndex = () => <Navigate to="/repartidor/solicitudes" replace />;

export default DriverLayout;
