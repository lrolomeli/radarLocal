# Plan: Navegación con header global y drawer lateral

> **Estado:** Implementado — commit `1fb5a5c` (repo `ecomdelivery`).

## 1. Contexto

La app de delivery creció con un header por página (`StoreHeader`) y sin navegación global: no hay forma de saltar entre vistas salvo botones de atrás o la página de cuenta. gs-ecom tiene un patrón probado (Layout + MobileMenuContext + MobileHeader + SideDrawer) pero su diseño no se copia aquí.

## 2. Objetivo

Introducir un **shell compartido** para las vistas cliente con:

- Header global (logo/atrás + título + hamburguesa a la derecha).
- Drawer deslizante **desde la derecha** con la navegación esencial, acciones de sesión y soporte.
- Hamburger también en los paneles Admin/Super/Repartidor.
- Sin reestructurar el contenido de las vistas existentes.

## 3. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Botón hamburguesa | A la derecha, en toda la app (cliente y paneles) |
| D2 | Dirección del drawer | Se desliza desde la derecha |
| D3 | Arquitectura | Layout compartido (`ClientLayout`) con `Outlet` |
| D4 | Carrito | Se mueve al drawer (con badge); el header queda con la hamburguesa |
| D5 | Cuenta | El acceso a cuenta se mueve al drawer |
| D6 | Auth | Login/registro/verificación sin header ni drawer |
| D7 | Soporte | WhatsApp configurable (`VITE_SUPPORT_WHATSAPP`); oculto si vacío |
| D8 | Alcance del menú | Esencial (navegación, cuenta, paneles, sesión, soporte); el detalle queda dentro de cada vista |

## 4. Archivos

### Nuevos

| Archivo | Rol |
|---|---|
| `frontend/src/contexts/MobileMenuContext.jsx` | Estado abierto/cerrado del drawer. |
| `frontend/src/components/layout/AppHeader.jsx` | Header global con atrás/logo, título, slot de acciones y hamburguesa. |
| `frontend/src/components/layout/HeaderAction.jsx` | Portal al slot del header para acciones específicas de página. |
| `frontend/src/components/layout/AppDrawer.jsx` | Drawer derecho con navegación por rol. |
| `frontend/src/components/layout/ClientLayout.jsx` | `AppHeader` + `Outlet` con metadata por ruta. |

### Modificados

- `frontend/src/main.jsx`, `frontend/src/App.jsx` (rutas anidadas + drawer global).
- `frontend/src/config.js` (`supportLink`).
- Páginas cliente: `HomePage`, `MapPage`, `CartPage`, `CheckoutPage`, `MyOrdersPage`, `BusinessPage`, `AccountPage`, `AddressesPage`.
- Paneles: `AdminLayout`, `SuperLayout`, `DriverLayout`.
- `frontend/src/index.css` (animación del drawer).
- `.env.example`, `docker-compose.yml` (`VITE_SUPPORT_WHATSAPP`).

## 5. Criterios de aceptación

- [x] Hamburger visible en vistas cliente y paneles; abre el drawer desde la derecha.
- [x] El drawer cierra al navegar, con `Esc`, backdrop y botón `X`; bloquea scroll.
- [x] Menú por rol: navegación, cuenta, paneles, sesión y soporte.
- [x] `AccountPage`/`AddressesPage` sin header duplicado.
- [x] Login/registro/verificación sin header ni drawer.
- [x] `npm run lint` (0 warnings) y `npm run build` pasan.
