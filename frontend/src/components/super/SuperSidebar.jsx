import { NavLink, Link, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Inbox,
  Users,
  Store,
  Ruler,
  MapPin,
  Ticket,
  Settings,
  LogOut,
  ExternalLink,
  MessageSquare,
  TrendingUp,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useChatUnread } from "../../hooks/useChatUnread.js";
import Logo from "../layout/Logo.jsx";

const GROUPS = [
  {
    label: "Operación",
    items: [
      { to: "/super", label: "Dashboard", icon: LayoutDashboard, end: true },
      { to: "/super/ordenes", label: "Órdenes", icon: Inbox },
      { to: "/super/solicitudes", label: "Solicitudes", icon: MessageSquare },
      { to: "/super/mensajes", label: "Mensajes", icon: MessageSquare },
      { to: "/super/sugerencias", label: "Sugerencias", icon: MessageSquare },
      { to: "/super/usuarios", label: "Usuarios", icon: Users },
    ],
  },
  {
    label: "Inteligencia",
    items: [
      { to: "/super/inteligencia", label: "Rentabilidad", icon: TrendingUp },
      { to: "/super/ventas-externas", label: "Ventas externas", icon: MessageCircle },
    ],
  },
  {
    label: "Catálogo",
    items: [
      { to: "/super/negocios", label: "Negocios", icon: Store },
      { to: "/super/reclamos", label: "Reclamos", icon: ShieldCheck },
      { to: "/super/oficinas", label: "Oficinas", icon: MapPin },
      { to: "/super/unidades", label: "Unidades", icon: Ruler },
      { to: "/super/cupones", label: "Cupones", icon: Ticket },
    ],
  },
  {
    label: "Sistema",
    items: [
      { to: "/super/ajustes", label: "Ajustes", icon: Settings },
    ],
  },
];

const SuperSidebar = () => {
  const { user, logout } = useAuth();
  const { total: chatUnread } = useChatUnread();
  const navigate = useNavigate();
  const name = `${user?.first_name || ""} ${user?.last_name || ""}`.trim() || "Super admin";

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <aside className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 bg-ate-bg-card border-r border-ate-border">
      <div className="flex items-center gap-2.5 px-5 h-16 shrink-0 border-b border-ate-border">
        <Logo size="sm" />
        <div className="min-w-0">
          <p className="text-ate-sm font-bold text-ate-text-primary m-0 truncate">Super admin</p>
          <p className="text-ate-2xs text-ate-text-hint m-0 truncate">{name}</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {GROUPS.map((group) => (
          <div key={group.label}>
            <p className="text-ate-3xs font-bold uppercase tracking-wider text-ate-text-hint m-0 mb-1.5 px-2">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  replace
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-2.5 py-2 rounded-ate-md text-ate-sm font-semibold no-underline transition-colors ${
                      isActive
                        ? "bg-ate-bg-badge text-ate-text-primary"
                        : "text-ate-text-secondary hover:bg-ate-bg-badge"
                    }`
                  }
                >
                  <Icon size={16} />
                  <span className="flex-1">{label}</span>
                  {to === "/super/mensajes" && chatUnread > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ate-red px-1 text-ate-3xs font-bold text-white">
                      {chatUnread > 99 ? "99+" : chatUnread}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-ate-border space-y-2">
        <Link
          to="/"
          className="flex items-center gap-2 px-2.5 py-2 rounded-ate-md text-ate-xs font-semibold text-ate-text-secondary no-underline hover:bg-ate-bg-badge"
        >
          <ExternalLink size={14} /> Volver al sitio
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-ate-md text-ate-xs font-semibold text-ate-red bg-transparent border-none cursor-pointer hover:bg-ate-bg-badge"
        >
          <LogOut size={14} /> Cerrar sesión
        </button>
      </div>
    </aside>
  );
};

export default SuperSidebar;
