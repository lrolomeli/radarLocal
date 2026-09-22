import { Outlet, useLocation } from "react-router-dom";
import AppHeader from "./AppHeader.jsx";
import { useMobileMenu } from "../../contexts/MobileMenuContext.jsx";

const resolveHeader = (pathname) => {
  if (pathname.startsWith("/mis-ordenes/")) {
    return { backTo: "/mis-ordenes", title: "Detalle del pedido" };
  }
  switch (pathname) {
    case "/":
      return { backTo: null, title: null };
    case "/mapa":
      return { backTo: "/", title: "Mapa" };
    case "/negocios":
      return { backTo: "/", title: "Negocios" };
    case "/carrito":
      return { backTo: "/", title: "Carrito" };
    case "/carrito/checkout":
      return { backTo: "/carrito", title: "Checkout" };
    case "/mis-ordenes":
      return { backTo: "/", title: "Mis pedidos" };
    case "/cuenta":
      return { backTo: "/", title: "Mi cuenta" };
    case "/cuenta/direcciones":
      return { backTo: "/cuenta", title: "Mis direcciones" };
    case "/cuenta/negocios":
      return { backTo: "/", title: "Mis negocios" };
    default:
      return { backTo: "back", title: null };
  }
};

const ClientLayout = () => {
  const { pathname } = useLocation();
  const { openMenu } = useMobileMenu();
  const { backTo, title } = resolveHeader(pathname);

  return (
    <div className="min-h-screen bg-ate-bg-page">
      <AppHeader backTo={backTo} title={title} onOpenMenu={openMenu} />
      <Outlet />
    </div>
  );
};

export default ClientLayout;
