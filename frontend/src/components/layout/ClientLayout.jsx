import { Outlet, useLocation } from "react-router-dom";
import AppHeader from "./AppHeader.jsx";
import { useMobileMenu } from "../../contexts/MobileMenuContext.jsx";
import { useHeaderTitle } from "../../contexts/HeaderTitleContext.jsx";
import { usePageMeta } from "../../hooks/usePageMeta.js";

const resolveHeader = (pathname) => {
  if (pathname === "/") {
    return { showBack: false, title: null };
  }
  if (pathname.startsWith("/mis-ordenes/")) {
    return { showBack: true, title: "Detalle del pedido" };
  }
  if (pathname.startsWith("/perfil/")) {
    return { showBack: true, title: "Perfil" };
  }
  switch (pathname) {
    case "/mapa":
      return { showBack: true, title: "Mapa" };
    case "/mercado":
      return { showBack: true, title: "Mercado" };
    case "/mercado/registrar":
      return { showBack: true, title: "Registrar compra" };
    case "/mercado/mis-compras":
      return { showBack: true, title: "Mis compras" };
    case "/negocios":
      return { showBack: true, title: "Negocios" };
    case "/nosotros":
      return { showBack: true, title: "Nosotros" };
    case "/negocios/registro":
      return { showBack: true, title: "Registrar negocio" };
    case "/feed":
      return { showBack: true, title: "Feed" };
    case "/explorador":
      return { showBack: true, title: "Explorador" };
    case "/explorador/agregar":
      return { showBack: true, title: "Agregar lugar" };
    case "/carrito":
      return { showBack: true, title: "Carrito" };
    case "/carrito/entrega":
      return { showBack: true, title: "Entrega" };
    case "/carrito/checkout":
      return { showBack: true, title: "Resumen del pedido" };
    case "/mis-ordenes":
      return { showBack: true, title: "Mis pedidos" };
    case "/mensajes":
      return { showBack: true, title: "Mensajes" };
    case "/cuenta":
      return { showBack: true, title: "Mi cuenta" };
    case "/cuenta/direcciones":
      return { showBack: true, title: "Mis direcciones" };
    case "/cuenta/negocios":
      return { showBack: true, title: "Mis negocios" };
    case "/cuenta/negocios/nuevo":
      return { showBack: true, title: "Nuevo negocio" };
    case "/cupones":
      return { showBack: true, title: "Cupones" };
    default:
      return { showBack: true, title: null };
  }
};

const PAGE_META = {
  "/": {
    title: null,
    description:
      "Pide a los negocios locales de tu colonia y recibe en tu puerta con Aytencargo.",
  },
  "/negocios": {
    title: "Negocios",
    description: "Explora los negocios y comercios disponibles cerca de ti.",
  },
  "/nosotros": {
    title: "Nosotros",
    description:
      "Conoce el origen, la visión y los principios de Aytencargo: un delivery justo para negocios, repartidores y clientes.",
  },
  "/negocios/registro": {
    title: "Registrar negocio",
    description:
      "Envía los datos de tu negocio y el equipo de Aytencargo te contactará por WhatsApp para verificarlo.",
  },
  "/mapa": {
    title: "Mapa",
    description: "Encuentra negocios cerca de ti en el mapa de Aytencargo.",
  },
  "/mercado": {
    title: "Mercado",
    description:
      "La red de los usuarios: registra lo que compraste y consulta lo que compró la comunidad.",
  },
  "/mercado/registrar": {
    title: "Registrar compra",
    description: "Registra el producto, el precio y el negocio donde compraste.",
  },
  "/mercado/mis-compras": {
    title: "Mis compras",
    description: "Tu historial de compras registradas en el Mercado.",
  },
  "/feed": {
    title: "Feed",
    description: "Recomendaciones y publicaciones de la comunidad de Aytencargo.",
  },
  "/explorador": {
    title: "Explorador",
    description: "Tu rango, misiones, lugares y confirmaciones de la comunidad.",
  },
  "/explorador/agregar": {
    title: "Agregar lugar",
    description: "Agrega un lugar que no está en el mapa y compártelo con la comunidad.",
  },
  "/carrito": {
    title: "Carrito",
    description: "Revisa los productos de tu pedido antes de finalizar.",
  },
  "/carrito/entrega": {
    title: "Entrega",
    description: "Elige la modalidad de entrega y tu repartidor.",
  },
  "/carrito/checkout": {
    title: "Resumen del pedido",
    description: "Revisa y confirma tu dirección, cupón y total.",
  },
  "/mis-ordenes": {
    title: "Mis pedidos",
    description: "Consulta el estado de tus pedidos activos y tu historial.",
  },
  "/mensajes": {
    title: "Mensajes",
    description: "Conversaciones de tus pedidos y solicitudes.",
  },
  "/cuenta": {
    title: "Mi cuenta",
    description: "Administra tu perfil, reputación y accesos de Aytencargo.",
  },
  "/cuenta/direcciones": {
    title: "Mis direcciones",
    description: "Administra tus direcciones de entrega.",
  },
  "/cuenta/negocios": {
    title: "Mis negocios",
    description: "Administra los negocios que tienes en Aytencargo.",
  },
  "/cuenta/negocios/nuevo": {
    title: "Nuevo negocio",
    description: "Registra tu negocio y comienza a vender en Aytencargo.",
  },
  "/cupones": {
    title: "Cupones",
    description: "Consulta y canjea tus cupones de envío gratis.",
  },
};

const resolveMeta = (pathname) => {
  if (pathname.startsWith("/mis-ordenes/")) {
    return {
      title: "Detalle del pedido",
      description: "Sigue el estado de tu pedido en tiempo real.",
    };
  }
  if (pathname.startsWith("/perfil/")) {
    return {
      title: "Perfil",
      description: "Consulta el perfil público, las reseñas y las recomendaciones de la comunidad.",
    };
  }
  return PAGE_META[pathname] || null;
};

const ClientLayout = () => {
  const { pathname } = useLocation();
  const { openMenu } = useMobileMenu();
  const { title: dynamicTitle } = useHeaderTitle();
  const resolved = resolveHeader(pathname);
  const title = resolved.title ?? dynamicTitle;
  const meta = resolveMeta(pathname);

  usePageMeta({ ...(meta || {}), enabled: Boolean(meta) });

  return (
    <div className="min-h-screen bg-ate-bg-page">
      <AppHeader showBack={resolved.showBack} title={title} onOpenMenu={openMenu} />
      <Outlet />
    </div>
  );
};

export default ClientLayout;
