import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  X,
  Home,
  Map as MapIcon,
  ShoppingCart,
  Inbox,
  User,
  Store,
  ShieldCheck,
  Ticket,
  LogIn,
  LogOut,
  MessageCircle,
  MessageSquare,
  Heart,
  ShoppingBasket,
  Receipt,
  Newspaper,
  Compass,
} from "lucide-react";
import { useMobileMenu } from "../../contexts/MobileMenuContext.jsx";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useCart } from "../../contexts/CartContext.jsx";
import { useChatUnread } from "../../hooks/useChatUnread.js";
import { APP_NAME, supportLink } from "../../config.js";
import Logo from "./Logo.jsx";

const NavItem = ({ to, icon: Icon, label, badge, active, onNavigate }) => (
  <button
    type="button"
    onClick={() => onNavigate(to)}
    className={`ue-touch-target w-full flex items-center gap-3 px-3 rounded-ate-md text-left text-ate-sm font-medium transition-colors ${
      active ? "bg-ate-bg-badge text-ate-text-primary" : "text-ate-text-secondary hover:bg-ate-bg-badge"
    }`}
  >
    <Icon size={18} className={active ? "text-ate-text-primary" : "text-ate-text-hint"} />
    <span className="flex-1 min-w-0 truncate">{label}</span>
    {badge ? (
      <span className="min-w-5 h-5 px-1 grid place-items-center rounded-full bg-ate-ink text-white text-ate-2xs font-bold">
        {badge % 1 === 0 ? badge : badge.toFixed(1)}
      </span>
    ) : null}
  </button>
);

const Section = ({ title, children }) => (
  <div className="mb-4">
    <p className="text-ate-2xs font-bold uppercase tracking-wider text-ate-text-hint m-0 mb-2 px-1">
      {title}
    </p>
    <div className="space-y-1">{children}</div>
  </div>
);

const AppDrawer = () => {
  const { isOpen, closeMenu } = useMobileMenu();
  const { isLoggedIn, isSuperAdmin, businessRoles, user, logout } = useAuth();
  const { itemsCount } = useCart();
  const { total: chatUnread } = useChatUnread({ scope: "client", enabled: isLoggedIn });
  const location = useLocation();
  const navigate = useNavigate();
  const closeRef = useRef(null);

  useEffect(() => {
    closeMenu();
  }, [location.pathname, closeMenu]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") closeMenu();
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, closeMenu]);

  if (!isOpen) return null;

  const isActive = (to) =>
    to === "/" ? location.pathname === "/" : location.pathname.startsWith(to);

  const go = (to) => {
    navigate(to);
    closeMenu();
  };

  const handleLogout = () => {
    logout();
    navigate("/");
    closeMenu();
  };

  const whatsapp = supportLink();
  const name = `${user?.first_name || ""} ${user?.last_name || ""}`.trim();

  return (
    <div className="fixed inset-0 z-[400]">
      <button
        type="button"
        aria-label="Cerrar menú"
        onClick={closeMenu}
        className="absolute inset-0 bg-ate-overlay border-none cursor-default"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Menú de navegación"
        className="absolute right-0 top-0 h-full w-[300px] max-w-[85vw] bg-ate-bg-card border-l border-ate-border shadow-ate-modal flex flex-col animate-drawer-in"
      >
        <div className="flex items-center gap-3 px-4 h-14 shrink-0 border-b border-ate-border">
          <Logo size="sm" />
          <span className="flex-1 min-w-0 font-bold text-ate-base text-ate-text-primary truncate">
            {APP_NAME}
          </span>
          <button
            ref={closeRef}
            type="button"
            onClick={closeMenu}
            aria-label="Cerrar menú"
            className="grid place-items-center w-9 h-9 rounded-full bg-ate-bg-badge text-ate-text-primary"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          {isLoggedIn && (
            <div className="flex items-center gap-3 px-2 pb-4 mb-2 border-b border-ate-border">
              <span className="grid place-items-center w-10 h-10 shrink-0 rounded-full bg-ate-bg-badge text-ate-base font-bold text-ate-text-primary">
                {(name || user?.email || "U")[0].toUpperCase()}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-ate-sm font-semibold text-ate-text-primary truncate">
                  {name || "Mi cuenta"}
                </span>
                <span className="block text-ate-2xs text-ate-text-hint truncate">{user?.email}</span>
              </span>
            </div>
          )}

          <Section title="Navegación">
            <NavItem to="/" icon={Home} label="Inicio" active={isActive("/")} onNavigate={go} />
            <NavItem to="/feed" icon={Newspaper} label="Feed" active={isActive("/feed")} onNavigate={go} />
            <NavItem
              to="/explorador"
              icon={Compass}
              label="Explorador"
              active={isActive("/explorador")}
              onNavigate={go}
            />
            <NavItem to="/mapa" icon={MapIcon} label="Mapa" active={isActive("/mapa")} onNavigate={go} />
            <NavItem
              to="/mercado"
              icon={ShoppingBasket}
              label="Mercado"
              active={location.pathname === "/mercado"}
              onNavigate={go}
            />
            <NavItem to="/nosotros" icon={Heart} label="Nosotros" active={isActive("/nosotros")} onNavigate={go} />
            <NavItem
              to="/carrito"
              icon={ShoppingCart}
              label="Carrito"
              badge={itemsCount}
              active={isActive("/carrito")}
              onNavigate={go}
            />
          </Section>

          {isLoggedIn && (
            <Section title="Cuenta">
              <NavItem to="/mis-ordenes" icon={Inbox} label="Mis pedidos" active={isActive("/mis-ordenes")} onNavigate={go} />
              <NavItem to="/mercado/mis-compras" icon={Receipt} label="Mis compras" active={isActive("/mercado/mis-compras")} onNavigate={go} />
              <NavItem to="/mensajes" icon={MessageSquare} label="Mensajes" badge={chatUnread} active={isActive("/mensajes")} onNavigate={go} />
              <NavItem to="/cupones" icon={Ticket} label="Cupones" active={isActive("/cupones")} onNavigate={go} />
              {user?.uid && (
                <NavItem
                  to={`/perfil/${user.uid}`}
                  icon={User}
                  label="Mi perfil"
                  active={isActive("/perfil/")}
                  onNavigate={go}
                />
              )}
              <NavItem to="/cuenta" icon={User} label="Mi cuenta" active={location.pathname === "/cuenta"} onNavigate={go} />
            </Section>
          )}

          {isLoggedIn && (
            <Section title="Paneles">
              <NavItem
                to="/cuenta/negocios"
                icon={Store}
                label={
                  businessRoles.length
                    ? `Mis negocios (${businessRoles.length})`
                    : "Mis negocios"
                }
                active={isActive("/cuenta/negocios")}
                onNavigate={go}
              />
              {isSuperAdmin && (
                <NavItem to="/super" icon={ShieldCheck} label="Panel super admin" active={isActive("/super")} onNavigate={go} />
              )}
            </Section>
          )}

          <Section title="Sesión">
            {isLoggedIn ? (
              <button
                type="button"
                onClick={handleLogout}
                className="ue-touch-target w-full flex items-center gap-3 px-3 rounded-ate-md text-left text-ate-sm font-medium text-ate-red hover:bg-ate-red/10 transition-colors"
              >
                <LogOut size={18} /> Cerrar sesión
              </button>
            ) : (
              <>
                <NavItem to="/auth/login" icon={LogIn} label="Entrar" active={false} onNavigate={go} />
                <NavItem to="/auth/register" icon={User} label="Registrarme" active={false} onNavigate={go} />
              </>
            )}
          </Section>

          {whatsapp && (
            <Section title="Soporte">
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="ue-touch-target w-full flex items-center gap-3 px-3 rounded-ate-md text-left text-ate-sm font-medium text-ate-text-secondary hover:bg-ate-bg-badge no-underline transition-colors"
              >
                <MessageCircle size={18} className="text-ate-text-hint" /> Contacto
              </a>
            </Section>
          )}
        </div>
      </aside>
    </div>
  );
};

export default AppDrawer;
