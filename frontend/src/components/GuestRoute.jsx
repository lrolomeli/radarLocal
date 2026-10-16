import { Navigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";

const GuestRoute = ({ children }) => {
  const { authReady, isLoggedIn } = useAuth();
  if (!authReady) {
    return <div className="min-h-screen grid place-items-center text-ate-text-hint animate-skeleton-pulse">Cargando…</div>;
  }
  if (isLoggedIn) return <Navigate to="/" replace />;
  return children;
};

export default GuestRoute;
