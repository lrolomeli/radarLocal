import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";

const RoleRoute = ({ allow, children }) => {
  const location = useLocation();
  const { authReady, isLoggedIn, isSuperAdmin, businessRoles, isDriver } = useAuth();
  if (!authReady) {
    return <div className="min-h-screen grid place-items-center text-ate-text-hint animate-skeleton-pulse">Cargando…</div>;
  }
  if (!isLoggedIn) {
    return <Navigate to="/auth/login" replace state={{ from: location.pathname + location.search }} />;
  }

  let allowed = false;
  if (allow === "superadmin") allowed = isSuperAdmin;
  if (allow === "admin") allowed = isSuperAdmin || businessRoles.length > 0;
  if (allow === "driver") allowed = isDriver;

  if (!allowed) return <Navigate to="/" replace />;
  return children;
};

export default RoleRoute;