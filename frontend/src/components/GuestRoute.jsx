import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";
import { readFrom } from "../utils/authRedirect.js";

const GuestRoute = ({ children }) => {
  const location = useLocation();
  const { authReady, isLoggedIn } = useAuth();
  if (!authReady) {
    return <div className="min-h-screen grid place-items-center text-ate-text-hint animate-skeleton-pulse">Cargando…</div>;
  }
  if (isLoggedIn) return <Navigate to={readFrom(location)} replace />;
  return children;
};

export default GuestRoute;
