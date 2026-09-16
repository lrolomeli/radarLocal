import { Routes, Route } from "react-router-dom";
import PrivateRoute from "./components/PrivateRoute.jsx";
import RoleRoute from "./components/RoleRoute.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import VerifyEmailPage from "./pages/VerifyEmailPage.jsx";
import AccountPage from "./pages/AccountPage.jsx";
import AddressesPage from "./pages/AddressesPage.jsx";
import HomePage from "./pages/HomePage.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/auth/login" element={<LoginPage />} />
      <Route path="/auth/register" element={<RegisterPage />} />
      <Route path="/verify-email/:token" element={<VerifyEmailPage />} />

      <Route
        path="/cuenta"
        element={
          <PrivateRoute>
            <AccountPage />
          </PrivateRoute>
        }
      />

      <Route
        path="/cuenta/direcciones"
        element={
          <PrivateRoute>
            <AddressesPage />
          </PrivateRoute>
        }
      />

      <Route
        path="/super"
        element={
          <RoleRoute allow="superadmin">
            <div className="p-4 text-center text-ate-text-hint">Panel super admin (Fase 9)</div>
          </RoleRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <RoleRoute allow="admin">
            <div className="p-4 text-center text-ate-text-hint">Panel admin de negocio (Fase 4)</div>
          </RoleRoute>
        }
      />
      <Route
        path="/repartidor"
        element={
          <RoleRoute allow="driver">
            <div className="p-4 text-center text-ate-text-hint">Panel repartidor (Fase 8)</div>
          </RoleRoute>
        }
      />
    </Routes>
  );
}