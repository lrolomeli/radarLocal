# Plan: pausar tienda (admin) y despublicar negocio (super admin)

> **Estado:** Implementado — commit `ffce1d0`.

## 1. Contexto

Un administrador de negocio quiere poder **desactivar temporalmente su tienda** (p. ej. vacaciones) sin editar el horario: un toggle que impida **nuevas órdenes** pero **mantenga el comercio visible** en la plataforma (directorio, mapa, buscador y página pública). Adicionalmente, el **super admin** necesita una opción para **despublicar** un negocio, que sí lo saque por completo de la página pública.

Hoy existe un solo flag `businesses.active`, controlado por el admin desde `BrandPage` ("Negocio activo"), que oculta el negocio por completo — lo contrario a la pausa pedida. Se separan responsabilidades en dos flags.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Pausa | Nuevo `businesses.orders_paused BOOLEAN NOT NULL DEFAULT false`, controlado por el **admin del negocio** |
| D2 | Despublicar | `businesses.active`, controlado **solo por el super admin** (se retira `active` del panel/ruta del admin) |
| D3 | Visibilidad en pausa | El negocio **sigue visible** como "Cerrado" (`is_open = hours.open && !orders_paused`); en su página, aviso propio "Pronto estaremos de vuelta" |
| D4 | Add-to-cart en pausa | **Bloqueado** (página del negocio, home stacks y buscador); el negocio cerrado por horario conserva el comportamiento actual (permite agregar) |
| D5 | Nuevas órdenes | `validateAndPrice` rechaza con `403 orders_paused` (antes del check de horario); `active=false` sigue dando 404 |
| D6 | UI admin | Nueva tab **"Tienda"** con el toggle "Tienda activa"; se quita "Negocio activo" de `BrandPage` |
| D7 | UI super | Botón "Despublicar"/"Publicar" con confirmación + badge "Pausado" (lectura) en `BusinessesPage` |
| D8 | TOTP | La despublicación **no** pide TOTP (reversible, bajo riesgo); solo `ConfirmDialog` |
| D9 | Flags independientes | `orders_paused` se conserva aunque el negocio esté despublicado; al republicar aplica el valor que tenía |

## 3. Cambios

### Backend
- Migración `db/migrations/business-orders-paused.sql` + registro en `db/setup.js`.
- `repositories/businessRepository.js`: `orders_paused` en `BUSINESS_FIELDS` y en el `SELECT` de `listForUser`.
- `services/storefrontService.js`: `decorate` calcula `is_open = hours.open && !orders_paused` y expone `orders_paused`; se propaga en directorio, mapa, stacks, búsqueda y `getStorefront`.
- `services/orderService.js` `validateAndPrice`: si `orders_paused` → `403 orders_paused`.
- `routes/admin/business.js`: acepta `orders_paused`; **quita** el manejo de `active`.
- `routes/super/businesses.js`: sin cambios (ya acepta `active`).

### Frontend
- `App.jsx`: ruta `:businessId/tienda`.
- `pages/admin/AdminLayout.jsx`: tab "Tienda".
- `pages/admin/StorePage.jsx` (nueva): toggle "Tienda activa"; aviso si el negocio está despublicado.
- `pages/admin/BrandPage.jsx`: quita el toggle "Negocio activo" y el `active` del payload.
- `pages/BusinessPage.jsx`: aviso "Pronto estaremos de vuelta" y bloqueo de add-to-cart en pausa.
- `components/storefront/ProductCard.jsx` / `ProductRow.jsx`: prop `paused` deshabilita el botón de agregar.
- `hooks/useAddProductToCart.js`: guard si `business.orders_paused`.
- `utils/messages.js`: `BUSINESS_PAUSED_MESSAGE`.
- `pages/super/BusinessesPage.jsx`: "Despublicar"/"Publicar" + badge "Pausado".

### Tests
- `tests/helpers/api.js`: `createBusiness` acepta `ordersPaused`.
- `admin-business.test.js`: toggle de pausa; el admin ya no puede cambiar `active`.
- `orders.test.js`: pausa bloquea `quote`/`create` con `orders_paused`; el negocio pausado sigue en el storefront.
- `super-businesses.test.js`: despublicar lo saca del directorio y da 404; publicar lo restaura.

### Docs
- `plans/README.md`, `file-inventory.md`, `rules/design-rules.md`, `rules/backend-rules.md`.

## 4. Criterios de aceptación

- [x] El admin pausa/reactiva desde "Tienda" sin tocar horarios.
- [x] Pausado: visible como "Cerrado", sin add-to-cart ni pedidos.
- [x] Reactivado: vuelve a aceptar pedidos con su horario normal.
- [x] El super admin despublica/publica con confirmación; despublicado = 404 y fuera del directorio.
- [x] El admin ya no puede cambiar `active`.
- [x] El super admin ve el badge "Pausado" (solo lectura).
- [x] `npm run lint` (backend + frontend), `npm run build` y Jest pasan.

## 5. Verificación

- `cd frontend && npm run lint && npm run build` ✅
- `cd backend && npm run lint` ✅ y `npm test` ✅ (24 suites, 201 tests)
- Pendiente: prueba manual (pausar una tienda y despublicar un negocio).
