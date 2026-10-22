import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";

const PrivateRoute = ({ children }) => {
  const location = useLocation();
  const { authReady, isLoggedIn } = useAuth();
  if (!authReady) {
    return <div className="min-h-screen grid place-items-center text-ate-text-hint animate-skeleton-pulse">Cargando…</div>;
  }
  if (!isLoggedIn) {
    return <Navigate to="/auth/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return children;
};

export default PrivateRoute;