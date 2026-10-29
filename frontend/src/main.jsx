import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./contexts/AuthContext.jsx";
import { ToastProvider } from "./contexts/ToastContext.jsx";
import { CartProvider } from "./contexts/CartContext.jsx";
import { CheckoutDraftProvider } from "./contexts/CheckoutDraftContext.jsx";
import { MobileMenuProvider } from "./contexts/MobileMenuContext.jsx";
import { LocationProvider } from "./contexts/LocationContext.jsx";
import { HeaderTitleProvider } from "./contexts/HeaderTitleContext.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import App from "./App.jsx";
import "./index.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ToastProvider>
            <AuthProvider>
              <CartProvider>
                <CheckoutDraftProvider>
                  <MobileMenuProvider>
                    <LocationProvider>
                      <HeaderTitleProvider>
                        <App />
                      </HeaderTitleProvider>
                    </LocationProvider>
                  </MobileMenuProvider>
                </CheckoutDraftProvider>
              </CartProvider>
            </AuthProvider>
          </ToastProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </React.StrictMode>
);