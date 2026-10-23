import { Outlet, useLocation } from "react-router-dom";
import AppHeader from "./AppHeader.jsx";
import { useMobileMenu } from "../../contexts/MobileMenuContext.jsx";

const resolveHeader = (pathname) => {
  if (pathname === "/") {
    return { showBack: false, title: null };
  }
  if (pathname.startsWith("/mis-ordenes/")) {
    return { showBack: true, title: "Detalle del pedido" };
  }
  switch (pathname) {
    case "/mapa":
      return { showBack: true, title: "Mapa" };
    case "/negocios":
      return { showBack: true, title: "Negocios" };
    case "/carrito":
      return { showBack: true, title: "Carrito" };
    case "/carrito/checkout":
      return { showBack: true, title: "Checkout" };
    case "/mis-ordenes":
      return { showBack: true, title: "Mis pedidos" };
    case "/cuenta":
      return { showBack: true, title: "Mi cuenta" };
    case "/cuenta/direcciones":
      return { showBack: true, title: "Mis direcciones" };
    case "/cuenta/negocios":
      return { showBack: true, title: "Mis negocios" };
    case "/cuenta/negocios/nuevo":
      return { showBack: true, title: "Nuevo negocio" };
    default:
      return { showBack: true, title: null };
  }
};

const ClientLayout = () => {
  const { pathname } = useLocation();
  const { openMenu } = useMobileMenu();
  const { showBack, title } = resolveHeader(pathname);

  return (
    <div className="min-h-screen bg-ate-bg-page">
      <AppHeader showBack={showBack} title={title} onOpenMenu={openMenu} />
      <Outlet />
    </div>
  );
};

export default ClientLayout;
