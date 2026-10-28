# Plan: layout de escritorio para el panel super admin

> **Estado:** Implementado — pendiente commit.

## 1. Contexto

El frontend es mobile-only (`body` limitado a 480px). El super admin trabaja normalmente desde PC y necesita un panel que aproveche el ancho: sidebar fijo, dashboard operativo y páginas internas adaptadas. Es una excepción exclusiva para `/super`; cliente, admin de negocio y repartidor siguen igual.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Estilo | Sidebar fijo + dashboard central |
| D2 | Dashboard | Resumen operativo + accesos rápidos |
| D3 | Páginas internas | Adaptadas a desktop |
| D4 | Breakpoint | `lg` (1024px) |
| D5 | Móvil | Se conserva el layout actual |
| D6 | Alcance | Solo `/super` |
| D7 | Datos dashboard | `GET /_super/dashboard` |
| D8 | Migraciones | Ninguna |

## 3. Cambios

- **Backend**
  - `services/superDashboardService.js` con conteos y listas cortas.
  - `routes/super/dashboard.js`: `GET /_super/dashboard` solo super admin.
  - Métodos de dashboard en `businessRepository`, `userRepository`, `couponRepository`; órdenes reutilizan `findForSuper`/`countForSuper`.
  - Test de integración del endpoint y permisos.
- **Frontend**
  - `index.css`: `body[data-super-layout="true"] { max-width: none; }` desde `lg`.
  - `SuperLayout`: shell responsive con sidebar (desktop) y header/tabs actuales (móvil).
  - Nueva `pages/super/DashboardPage.jsx`.
  - Ruta índice `/super` → dashboard.
  - `services/superDashboardService.js`.
  - Adaptar Órdenes (tabla ancha), Negocios/Usuarios/Cupones/Unidades (grids), Ajustes/Seguridad (dos columnas), detalle de pedido (contenido + acciones) y formulario de negocio (ancho controlado).
  - Modales con ancho máximo en desktop.
- **Docs**
  - Actualizar regla “mobile only” a “mobile-first, desktop solo /super”.
  - `docs/file-inventory.md` y `docs/plans/README.md`.

## 4. Criterios de aceptación

- [x] Solo `/super` usa ancho completo en desktop.
- [x] Sidebar fijo con todas las secciones.
- [x] `/super` abre dashboard con KPIs, actividad y accesos rápidos.
- [x] Páginas internas aprovechan el ancho.
- [x] Móvil conserva el layout actual.
- [x] `X-Super-Key` sigue funcionando.
- [x] Lint, tests y build pasan.

## 5. Verificación

- `./scripts/run-all-tests.sh unit` ✅
  - Backend lint ✅
  - Jest: 37 suites, 285 tests ✅
  - Frontend lint ✅ y build ✅
  - Health checks: 4/4 ✅
- ESLint de los archivos de este cambio ✅ y `npm run build` ✅.
- Nota: un lint posterior de todo el frontend falla por cambios ajenos en `AddressWizard.jsx` (`pinEditing`, `reverseTimerRef`), no por este layout.
- Pendiente: revisión visual manual en 1366×768, 1920×1080 y 390px.
