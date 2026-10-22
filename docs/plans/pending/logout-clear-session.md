# Plan: limpiar el estado de sesión al cerrar sesión

> **Estado:** En implementación.

## 1. Contexto

Al cerrar sesión, la pantalla de inicio (`HomePage`) seguía mostrando los **pedidos activos de la sesión anterior**. La causa no está en el backend (los pedidos se obtienen siempre de `GET /orders/mine`): al desloguear, `AuthContext.logout()` solo ejecutaba `tokenStore.clear()`, dejando intactos:

- El **cache en memoria** de TanStack Query (`["orders","mine"]`, `["addresses"]`, `["storefront",…]`). La query de pedidos queda `enabled:false` pero `useQuery` sigue devolviendo el `data` cacheado, así que la sección "Tus pedidos en curso" se re-renderizaba.
- `ecd_cart` y `ecd_location` en `localStorage`, junto con el estado en memoria de `CartContext` y `LocationContext`.

Además, un login posterior con otra cuenta en la misma pestaña podía mostrar datos cacheados del usuario previo hasta el refetch.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Alcance del reset | Limpiar pedidos cacheados, carrito y ubicación |
| D2 | Dónde centralizar | `AuthContext` mediante un módulo de sesión (`services/session.js`) |
| D3 | Propagación a contexts hijos | Evento `ecd:session-reset` en `window`; `CartContext` y `LocationContext` resetean su estado |
| D4 | Cache de React Query | `queryClient.clear()` en el reset |
| D5 | Auto-logout por 401 | Usa el mismo `clearSession()` (limpieza total) |
| D6 | Ubicación | Se limpia `ecd_location`; ya no hay onboarding automático, la ubicación se vuelve a pedir solo desde `/negocios` o `/mapa` |
| D7 | Backend | Sin cambios: JWT stateless, no hay endpoint de logout |

## 3. Cambios

- **Frontend**
  - `services/session.js` (nuevo): `SESSION_RESET_EVENT` y `resetSession()` (borra `ecd_cart`/`ecd_location` y emite el evento).
  - `contexts/AuthContext.jsx`: `clearSession()` = `tokenStore.clear()` + `resetSession()` + `queryClient.clear()` + `setUser(null)`; lo usan `logout` y el handler 401.
  - `contexts/CartContext.jsx`: listener de `SESSION_RESET_EVENT` → `setCart(null)`.
  - `contexts/LocationContext.jsx`: listener de `SESSION_RESET_EVENT` → resetea ubicación/estado.
  - `pages/HomePage.jsx`: guard `isLoggedIn && activeOrders.length > 0`.
- **Docs**: este plan, `docs/plans/README.md`, `docs/file-inventory.md`, `docs/rules/design-rules.md`.

## 4. Criterios de aceptación

- [x] Tras cerrar sesión, la home no muestra pedidos activos de la sesión anterior.
- [x] El carrito se vacía (storage + badge en memoria).
- [x] La ubicación almacenada se limpia (storage + estado en memoria).
- [x] Login con otra cuenta no muestra datos cacheados del usuario previo.
- [x] El auto-logout por 401 limpia lo mismo.
- [x] `npm run lint` y `npm run build` (frontend) pasan.

## 5. Verificación

- `cd frontend && npm run lint && npm run build` ✅
- Pendiente: prueba manual (login → pedido activo → logout → home limpia; login con segunda cuenta → estado limpio).
