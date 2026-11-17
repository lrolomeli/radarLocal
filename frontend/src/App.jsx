import { lazy, Suspense } from "react";
import { Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import PrivateRoute from "./components/PrivateRoute.jsx";
import RoleRoute from "./components/RoleRoute.jsx";
import GuestRoute from "./components/GuestRoute.jsx";
import ClientLayout from "./components/layout/ClientLayout.jsx";
import AppDrawer from "./components/layout/AppDrawer.jsx";
import OfflineBanner from "./components/layout/OfflineBanner.jsx";
import Skeleton from "./ui/Skeleton.jsx";
import HomePage from "./pages/HomePage.jsx";
import AdminLayout from "./pages/admin/AdminLayout.jsx";
import DriverLayout, { DriverIndex } from "./pages/driver/DriverLayout.jsx";
import SuperLayout from "./pages/super/SuperLayout.jsx";
import SuperKeyGate from "./components/super/SuperKeyGate.jsx";

const LoginPage = lazy(() => import("./pages/LoginPage.jsx"));
const RegisterPage = lazy(() => import("./pages/RegisterPage.jsx"));
const LegalPage = lazy(() => import("./pages/LegalPage.jsx"));
const AboutPage = lazy(() => import("./pages/AboutPage.jsx"));
const VerifyEmailPage = lazy(() => import("./pages/VerifyEmailPage.jsx"));
const AccountPage = lazy(() => import("./pages/AccountPage.jsx"));
const AddressesPage = lazy(() => import("./pages/AddressesPage.jsx"));
const SecurityPage = lazy(() => import("./pages/account/SecurityPage.jsx"));
const MyBusinessesPage = lazy(() => import("./pages/account/MyBusinessesPage.jsx"));
const NewBusinessPage = lazy(() => import("./pages/account/NewBusinessPage.jsx"));
const DirectoryPage = lazy(() => import("./pages/DirectoryPage.jsx"));
const BusinessPage = lazy(() => import("./pages/BusinessPage.jsx"));
const CartPage = lazy(() => import("./pages/CartPage.jsx"));
const DeliveryStepPage = lazy(() => import("./pages/DeliveryStepPage.jsx"));
const MyOrdersPage = lazy(() => import("./pages/MyOrdersPage.jsx"));
const OrderDetailPage = lazy(() => import("./pages/OrderDetailPage.jsx"));
const MessagesPage = lazy(() => import("./pages/MessagesPage.jsx"));
const CouponsPage = lazy(() => import("./pages/CouponsPage.jsx"));
const MarketPage = lazy(() => import("./pages/MarketPage.jsx"));
const MarketNewPurchasePage = lazy(() => import("./pages/MarketNewPurchasePage.jsx"));
const MarketMyPurchasesPage = lazy(() => import("./pages/MarketMyPurchasesPage.jsx"));
const FeedPage = lazy(() => import("./pages/FeedPage.jsx"));
const ProfilePage = lazy(() => import("./pages/ProfilePage.jsx"));
const ExplorerPage = lazy(() => import("./pages/ExplorerPage.jsx"));
const AddPlacePage = lazy(() => import("./pages/AddPlacePage.jsx"));
const BusinessRequestPage = lazy(() => import("./pages/BusinessRequestPage.jsx"));
const BusinessRequestsPage = lazy(() => import("./pages/super/BusinessRequestsPage.jsx"));
const InvitesPage = lazy(() => import("./pages/super/InvitesPage.jsx"));
const CheckoutPage = lazy(() => import("./pages/CheckoutPage.jsx"));
const MapPage = lazy(() => import("./pages/MapPage.jsx"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage.jsx"));

const DriverRequestsPage = lazy(() => import("./pages/driver/RequestsPage.jsx"));
const DriverActivePage = lazy(() => import("./pages/driver/ActivePage.jsx"));
const DriverHistoryPage = lazy(() => import("./pages/driver/HistoryPage.jsx"));
const DriverZonePage = lazy(() => import("./pages/driver/ZonePage.jsx"));
const DriverPricingPage = lazy(() => import("./pages/driver/PricingPage.jsx"));
const DriverReturnsPage = lazy(() => import("./pages/driver/ReturnsPage.jsx"));

const ProductsPage = lazy(() => import("./pages/admin/ProductsPage.jsx"));
const MenuPage = lazy(() => import("./pages/admin/MenuPage.jsx"));
const SchedulePage = lazy(() => import("./pages/admin/SchedulePage.jsx"));
const StorePage = lazy(() => import("./pages/admin/StorePage.jsx"));
const LocationPage = lazy(() => import("./pages/admin/LocationPage.jsx"));
const AdminOrdersPage = lazy(() => import("./pages/admin/OrdersPage.jsx"));
const AdminRequestsPage = lazy(() => import("./pages/admin/RequestsPage.jsx"));
const AdminMessagesPage = lazy(() => import("./pages/admin/MessagesPage.jsx"));

const BusinessesPage = lazy(() => import("./pages/super/BusinessesPage.jsx"));
const ClaimsPage = lazy(() => import("./pages/super/ClaimsPage.jsx"));
const BusinessForm = lazy(() => import("./pages/super/BusinessForm.jsx"));
const OfficesPage = lazy(() => import("./pages/super/OfficesPage.jsx"));
const SuperDashboardPage = lazy(() => import("./pages/super/DashboardPage.jsx"));
const SuperOrdersPage = lazy(() => import("./pages/super/OrdersPage.jsx"));
const SuperRequestsPage = lazy(() => import("./pages/super/RequestsPage.jsx"));
const SuperOrderDetailPage = lazy(() => import("./pages/super/OrderDetailPage.jsx"));
const UsersPage = lazy(() => import("./pages/super/UsersPage.jsx"));
const UnitsPage = lazy(() => import("./pages/super/UnitsPage.jsx"));
const SuperMessagesPage = lazy(() => import("./pages/super/MessagesPage.jsx"));
const SettingsPage = lazy(() => import("./pages/super/SettingsPage.jsx"));
const SuperCouponsPage = lazy(() => import("./pages/super/CouponsPage.jsx"));
const SuperSuggestionsPage = lazy(() => import("./pages/super/SuggestionsPage.jsx"));
const IntelligencePage = lazy(() => import("./pages/super/IntelligencePage.jsx"));
const ExternalSalesPage = lazy(() => import("./pages/super/ExternalSalesPage.jsx"));

const PageFallback = () => (
  <div className="min-h-screen bg-ate-bg-page" aria-busy="true" aria-label="Cargando">
    <div className="h-14 border-b border-ate-border bg-ate-bg-page" />
    <div className="p-4 space-y-3">
      <Skeleton className="h-7 w-2/3 rounded-ate-md" />
      <Skeleton className="h-40 rounded-ate-lg" />
      <Skeleton className="h-40 rounded-ate-lg" />
      <Skeleton className="h-24 rounded-ate-lg" />
    </div>
  </div>
);

const AdminProductsRedirect = () => {
  const { businessId } = useParams();
  return <Navigate to={`/admin/${businessId}/productos`} replace />;
};

const AdminBusinessRedirect = () => {
  const { businessId } = useParams();
  return <Navigate to={`/admin/${businessId}/pedidos`} replace />;
};

const AdminOrdersRedirect = () => {
  const { businessId } = useParams();
  const { search } = useLocation();
  return <Navigate to={`/admin/${businessId}/pedidos${search}`} replace />;
};

const AdminStoreRedirect = () => {
  const { businessId } = useParams();
  return <Navigate to={`/admin/${businessId}/tienda`} replace />;
};

function DeliveryApp() {
  return (
    <Suspense fallback={<PageFallback />}>
      <OfflineBanner />
      <AppDrawer />
      <Routes>
        <Route path="/ingresar" element={<Navigate to="/auth/login" replace />} />
        <Route path="/registro" element={<Navigate to="/auth/register" replace />} />
        <Route path="/auth/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
        <Route path="/auth/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />
        <Route path="/terminos" element={<LegalPage document="terms" />} />
        <Route path="/terminos-repartidor" element={<LegalPage document="driverTerms" />} />
        <Route path="/terminos-negocio" element={<LegalPage document="businessTerms" />} />
        <Route path="/aviso-de-privacidad" element={<LegalPage document="privacy" />} />
        <Route path="/verify-email/:token" element={<VerifyEmailPage />} />

        <Route element={<ClientLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/negocios" element={<DirectoryPage />} />
          <Route path="/nosotros" element={<AboutPage />} />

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
            path="/cuenta/seguridad"
            element={
              <PrivateRoute>
                <SecurityPage />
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

          <Route
            path="/cuenta/negocios/nuevo"
            element={
              <PrivateRoute>
                <NewBusinessPage />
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
            path="/mensajes"
            element={
              <PrivateRoute>
                <MessagesPage />
              </PrivateRoute>
            }
          />

          <Route
            path="/carrito/entrega"
            element={
              <PrivateRoute>
                <DeliveryStepPage />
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

          <Route path="/mercado" element={<MarketPage />} />          <Route
            path="/mercado/registrar"
            element={
              <PrivateRoute>
                <MarketNewPurchasePage />
              </PrivateRoute>
            }
          />
          <Route
            path="/mercado/mis-compras"
            element={
              <PrivateRoute>
                <MarketMyPurchasesPage />
              </PrivateRoute>
            }
          />

          <Route path="/feed" element={<FeedPage />} />
          <Route path="/perfil/:uid" element={<ProfilePage />} />
          <Route
            path="/negocios/registro"
            element={
              <PrivateRoute>
                <BusinessRequestPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/explorador"
            element={
              <PrivateRoute>
                <ExplorerPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/explorador/agregar"
            element={
              <PrivateRoute>
                <AddPlacePage />
              </PrivateRoute>
            }
          />

          <Route path="/:slug" element={<BusinessPage />} />
        </Route>

        <Route
          path="/super"
          element={
            <RoleRoute allow="superadmin">
              <SuperKeyGate>
                <SuperLayout />
              </SuperKeyGate>
            </RoleRoute>
          }
        >
          <Route index element={<SuperDashboardPage />} />
          <Route path="ordenes" element={<SuperOrdersPage />} />
          <Route path="ordenes/:id" element={<SuperOrderDetailPage />} />
          <Route path="solicitudes" element={<SuperRequestsPage />} />
          <Route path="mensajes" element={<SuperMessagesPage />} />
          <Route path="usuarios" element={<UsersPage />} />
          <Route path="negocios" element={<BusinessesPage />} />
          <Route path="negocios/nuevo" element={<BusinessForm />} />
          <Route path="altas" element={<BusinessRequestsPage />} />
          <Route path="invitaciones" element={<InvitesPage />} />
          <Route path="reclamos" element={<ClaimsPage />} />
          <Route path="oficinas" element={<OfficesPage />} />
          <Route path="unidades" element={<UnitsPage />} />
          <Route path="catalogo" element={<Navigate to="/super/negocios" replace />} />
          <Route path="cupones" element={<SuperCouponsPage />} />
          <Route path="sugerencias" element={<SuperSuggestionsPage />} />
          <Route path="inteligencia" element={<IntelligencePage />} />
          <Route path="ventas-externas" element={<ExternalSalesPage />} />
          <Route path="ajustes" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/super" replace />} />
        </Route>

        <Route
          path="/admin"
          element={
            <RoleRoute allow="admin">
              <AdminLayout />
            </RoleRoute>
          }
        >
          <Route path=":businessId" element={<AdminBusinessRedirect />} />
          <Route path=":businessId/pedidos" element={<AdminOrdersPage />} />
          <Route path=":businessId/solicitudes" element={<AdminRequestsPage />} />
          <Route path=":businessId/mensajes" element={<AdminMessagesPage />} />
          <Route path=":businessId/ordenes" element={<AdminOrdersRedirect />} />
          <Route path=":businessId/productos" element={<ProductsPage />} />
          <Route path=":businessId/lista" element={<AdminProductsRedirect />} />
          <Route path=":businessId/orden" element={<AdminProductsRedirect />} />
          <Route path=":businessId/importar" element={<AdminProductsRedirect />} />
          <Route path=":businessId/menu" element={<MenuPage />} />
          <Route path=":businessId/marca" element={<AdminStoreRedirect />} />
          <Route path=":businessId/horarios" element={<SchedulePage />} />
          <Route path=":businessId/tienda" element={<StorePage />} />
          <Route path=":businessId/ubicacion" element={<LocationPage />} />
          <Route path=":businessId/url" element={<AdminStoreRedirect />} />
          <Route path=":businessId/envios" element={<AdminStoreRedirect />} />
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
          <Route path="solicitudes" element={<DriverRequestsPage />} />
          <Route path="disponibles" element={<Navigate to="/repartidor/solicitudes" replace />} />
          <Route path="activo" element={<DriverActivePage />} />
          <Route path="devoluciones" element={<DriverReturnsPage />} />
          <Route path="historial" element={<DriverHistoryPage />} />
          <Route path="zona" element={<DriverZonePage />} />
          <Route path="precio-envio" element={<DriverPricingPage />} />
          <Route path="reputacion" element={<Navigate to="/repartidor/historial" replace />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return <DeliveryApp />;
}
