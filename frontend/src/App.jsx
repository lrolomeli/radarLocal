import { lazy, Suspense } from "react";
import { isBrandHost } from "./config.js";
import { Routes, Route, Navigate } from "react-router-dom";
import PrivateRoute from "./components/PrivateRoute.jsx";
import RoleRoute from "./components/RoleRoute.jsx";
import GuestRoute from "./components/GuestRoute.jsx";
import ClientLayout from "./components/layout/ClientLayout.jsx";
import AppDrawer from "./components/layout/AppDrawer.jsx";
import LocationOnboardingGate from "./components/location/LocationOnboardingGate.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import LegalPage from "./pages/LegalPage.jsx";
import VerifyEmailPage from "./pages/VerifyEmailPage.jsx";
import AccountPage from "./pages/AccountPage.jsx";
import AddressesPage from "./pages/AddressesPage.jsx";
import MyBusinessesPage from "./pages/account/MyBusinessesPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import DirectoryPage from "./pages/DirectoryPage.jsx";
import BusinessPage from "./pages/BusinessPage.jsx";
import CartPage from "./pages/CartPage.jsx";
import MyOrdersPage from "./pages/MyOrdersPage.jsx";
import OrderDetailPage from "./pages/OrderDetailPage.jsx";
import CouponsPage from "./pages/CouponsPage.jsx";
import DriverLayout, { DriverIndex } from "./pages/driver/DriverLayout.jsx";
import DriverAvailablePage from "./pages/driver/AvailablePage.jsx";
import DriverActivePage from "./pages/driver/ActivePage.jsx";
import DriverHistoryPage from "./pages/driver/HistoryPage.jsx";
import DriverZonePage from "./pages/driver/ZonePage.jsx";
import DriverReputationPage from "./pages/driver/ReputationPage.jsx";
import DriverReturnsPage from "./pages/driver/ReturnsPage.jsx";
import CheckoutPage from "./pages/CheckoutPage.jsx";
import AdminLayout from "./pages/admin/AdminLayout.jsx";
import ProductsPage from "./pages/admin/ProductsPage.jsx";
import ProductListPage from "./pages/admin/ProductListPage.jsx";
import ImportPage from "./pages/admin/ImportPage.jsx";
import BrandPage from "./pages/admin/BrandPage.jsx";
import SchedulePage from "./pages/admin/SchedulePage.jsx";
import StorePage from "./pages/admin/StorePage.jsx";
import LocationPage from "./pages/admin/LocationPage.jsx";
import UrlPage from "./pages/admin/UrlPage.jsx";
import ShippingPage from "./pages/admin/ShippingPage.jsx";
import AdminOrdersPage from "./pages/admin/OrdersPage.jsx";
import SuperLayout from "./pages/super/SuperLayout.jsx";
import BusinessesPage from "./pages/super/BusinessesPage.jsx";
import BusinessForm from "./pages/super/BusinessForm.jsx";
import SuperOrdersPage from "./pages/super/OrdersPage.jsx";
import SuperOrderDetailPage from "./pages/super/OrderDetailPage.jsx";
import UsersPage from "./pages/super/UsersPage.jsx";
import TotpPage from "./pages/super/TotpPage.jsx";
import UnitsPage from "./pages/super/UnitsPage.jsx";
import CatalogPage from "./pages/super/CatalogPage.jsx";
import SettingsPage from "./pages/super/SettingsPage.jsx";
import SuperCouponsPage from "./pages/super/CouponsPage.jsx";

const MapPage = lazy(() => import("./pages/MapPage.jsx"));
const BrandHomePage = lazy(() => import("./pages/brand/BrandHomePage.jsx"));

const PageFallback = () => (
  <div className="min-h-screen grid place-items-center bg-ate-bg-page text-ate-text-hint text-ate-sm">
    Cargando…
  </div>
);

function DeliveryApp() {
  return (
    <Suspense fallback={<PageFallback />}>
      <AppDrawer />
      <LocationOnboardingGate />
      <Routes>
        <Route path="/auth/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
        <Route path="/auth/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />
        <Route path="/terminos" element={<LegalPage document="terms" />} />
        <Route path="/aviso-de-privacidad" element={<LegalPage document="privacy" />} />
        <Route path="/verify-email/:token" element={<VerifyEmailPage />} />

        <Route element={<ClientLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/negocios" element={<DirectoryPage />} />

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
            path="/cuenta/negocios"
            element={
              <PrivateRoute>
                <MyBusinessesPage />
              </PrivateRoute>
            }
          />

          <Route path="/mapa" element={<MapPage />} />
          <Route path="/carrito" element={<CartPage />} />

          <Route
            path="/mis-ordenes"
            element={
              <PrivateRoute>
                <MyOrdersPage />
              </PrivateRoute>
            }
          />

          <Route
            path="/mis-ordenes/:id"
            element={
              <PrivateRoute>
                <OrderDetailPage />
              </PrivateRoute>
            }
          />

          <Route
            path="/cupones"
            element={
              <PrivateRoute>
                <CouponsPage />
              </PrivateRoute>
            }
          />

          <Route
            path="/carrito/checkout"
            element={
              <PrivateRoute>
                <CheckoutPage />
              </PrivateRoute>
            }
          />

          <Route path="/:slug" element={<BusinessPage />} />
        </Route>

        <Route
          path="/super"
          element={
            <RoleRoute allow="superadmin">
              <SuperLayout />
            </RoleRoute>
          }
        >
          <Route index element={<Navigate to="/super/negocios" replace />} />
          <Route path="ordenes" element={<SuperOrdersPage />} />
          <Route path="ordenes/:id" element={<SuperOrderDetailPage />} />
          <Route path="usuarios" element={<UsersPage />} />
          <Route path="seguridad" element={<TotpPage />} />
          <Route path="negocios" element={<BusinessesPage />} />
          <Route path="negocios/nuevo" element={<BusinessForm />} />
          <Route path="unidades" element={<UnitsPage />} />
          <Route path="catalogo" element={<CatalogPage />} />
          <Route path="cupones" element={<SuperCouponsPage />} />
          <Route path="ajustes" element={<SettingsPage />} />
        </Route>

        <Route
          path="/admin"
          element={
            <RoleRoute allow="admin">
              <AdminLayout />
            </RoleRoute>
          }
        >
          <Route path=":businessId/ordenes" element={<AdminOrdersPage />} />
          <Route path=":businessId/productos" element={<ProductsPage />} />
          <Route path=":businessId/lista" element={<ProductListPage />} />
          <Route path=":businessId/importar" element={<ImportPage />} />
          <Route path=":businessId/marca" element={<BrandPage />} />
          <Route path=":businessId/horarios" element={<SchedulePage />} />
          <Route path=":businessId/tienda" element={<StorePage />} />
          <Route path=":businessId/ubicacion" element={<LocationPage />} />
          <Route path=":businessId/url" element={<UrlPage />} />
          <Route path=":businessId/envios" element={<ShippingPage />} />
        </Route>

        <Route
          path="/repartidor"
          element={
            <RoleRoute allow="driver">
              <DriverLayout />
            </RoleRoute>
          }
        >
          <Route index element={<DriverIndex />} />
          <Route path="disponibles" element={<DriverAvailablePage />} />
          <Route path="activo" element={<DriverActivePage />} />
          <Route path="devoluciones" element={<DriverReturnsPage />} />
          <Route path="historial" element={<DriverHistoryPage />} />
          <Route path="zona" element={<DriverZonePage />} />
          <Route path="reputacion" element={<DriverReputationPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  if (isBrandHost()) {
    return (
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<BrandHomePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    );
  }
  return <DeliveryApp />;
}
