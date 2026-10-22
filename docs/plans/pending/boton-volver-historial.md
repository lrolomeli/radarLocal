# Plan: botón volver basado en historial

> **Estado:** En implementación — código completo, `lint` y `build` pasan; pendiente commit y verificación manual.

## 1. Contexto

Los botones de volver de la app mezclan dos comportamientos: algunos usan
`navigate(-1)` y otros redirigen a rutas fijas (`/`, `/cuenta`, `/mis-ordenes`,
`/super/ordenes`, etc.). En `ClientLayout`, la mayoría de las rutas vuelve
directamente a `/` aunque el usuario venga de otra pantalla.

Se unifica el comportamiento: **volver siempre regresa a la página anterior del
historial**. Si no hay historial previo dentro de la app (link directo, recarga o
pestaña nueva), se usa `/` como fallback.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Alcance | Todos los botones de volver: header de cliente, paneles admin/super/repartidor, auth y enlaces inline "Volver a…". |
| D2 | Fallback | `/` cuando no existe historial previo. |
| D3 | Detección | `window.history.state.idx > 0`, índice que mantiene React Router. Evita salir de la app con `navigate(-1)` en entradas externas o directas. |
| D4 | Excluidos | Pasos internos de wizards/modales (`AddressWizard`, `LocationPromptModal`, `GroupingProductsModal`) y navegaciones de acción ("Editar carrito", acciones post-checkout). |
| D5 | Textos | Los enlaces "Volver a X" pasan a "Volver" porque el destino deja de ser fijo. |

## 3. Cambios

### Frontend
- `hooks/useBack.js` (nuevo): hook `useBack()` con `navigate(-1)` y fallback `/`.
- `components/layout/AppHeader.jsx`: `backTo` → `showBack`; botón con `useBack()`.
- `components/layout/ClientLayout.jsx`: metadata por ruta con `showBack` y título, sin destinos fijos.
- `components/ui.jsx` (`AuthShell`): `backTo` → `showBack`; botón con `useBack()`.
- `pages/LoginPage.jsx`, `RegisterPage.jsx`, `LegalPage.jsx`, `VerifyEmailPage.jsx`: ajustar a `showBack`.
- `pages/admin/AdminLayout.jsx`, `pages/driver/DriverLayout.jsx`, `pages/super/SuperLayout.jsx`: `useBack()`.
- `pages/BusinessPage.jsx`, `pages/OrderDetailPage.jsx`, `pages/super/OrderDetailPage.jsx`, `pages/super/BusinessForm.jsx`: botones inline con `useBack()`.

### Docs
- `docs/rules/design-rules.md`: regla de navegación con historial y fallback.
- `docs/file-inventory.md`: fila de `useBack.js` y descripciones de headers.

## 4. Criterios de aceptación

- [ ] Home → Negocios → negocio → volver regresa a Negocios (no a `/`).
- [ ] Detalle de pedido abierto desde "Mis pedidos" → volver regresa a la lista.
- [ ] Cambiar de tab en un panel → volver regresa a la tab anterior.
- [ ] Login abierto desde un negocio → volver regresa al negocio.
- [ ] Abrir una ruta directamente o recargar → volver va a `/`.
- [ ] Los pasos internos de wizards/modales siguen funcionando igual.
- [ ] `npm run lint` y `npm run build` pasan.
