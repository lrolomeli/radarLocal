# Plan: visualización de logo de negocio y fondos de PNG

> **Estado:** Implementado — commit `24b5d33` (repo `ecomdelivery`).

## 1. Contexto

- En `/cuenta/negocios` (`frontend/src/pages/account/MyBusinessesPage.jsx`) siempre se mostraba el ícono genérico `Store`, aunque el negocio tuviera logo.
- El logo no estaba disponible en esa página: `businessRoles` viene de `/me` → `getUserRoles` (`backend/src/services/authService.js`), cuyos `SELECT` solo traían `id, slug, name`.
- La mayoría de los logos son PNG con transparencia, pero los contenedores usaban `bg-ate-bg-badge` (`#ede8e2`) / `bg-ate-bg-card`, por lo que el área transparente mostraba una caja de color en vez del fondo real.
- El patrón `logo ? <img object-cover> : <Store>` estaba duplicado en 13 sitios.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Fuente del logo en `/cuenta/negocios` | Incluir `b.logo` en `getUserRoles` (`/me`), sin request extra |
| D2 | Reutilización | Componente único `frontend/src/ui/BusinessLogo.jsx` |
| D3 | Fondo | Con logo: contenedor sin fondo (PNG transparente se fusiona). Sin logo: `bg-ate-bg-badge` + `Store` |
| D4 | Ajuste de imagen | `object-contain` en todos los logos (no recorta el PNG) |
| D5 | Alcance | Migrar los 13 sitios de render de logo |

## 3. Cambios

- **Backend**: `authService.getUserRoles` incluye `b.logo` en ambos `SELECT` y en el objeto mapeado.
- **Frontend**: nuevo `ui/BusinessLogo.jsx`; migración de `MyBusinessesPage`, `BusinessCard`, `BusinessLogoGrid`, `ProductStack`, `ProductSearchModal`, `BrandDirectory`, `BrandHero`, `CartPage`, `MapPage`, `BusinessPage`, `AdminLayout`, `super/BusinessesPage`, `admin/BrandPage`; se quitan los `bg-*` de los contenedores de logo.
- **Docs**: regla en `docs/rules/design-rules.md`.

## 4. Criterios de aceptación

- [x] `/cuenta/negocios` muestra el logo del negocio si existe, con fallback a `Store`.
- [x] Donde hay logo no se ve caja de fondo (blending con el fondo real).
- [x] Sin logo se mantiene el fallback `Store` sobre `bg-ate-bg-badge`.
- [x] Logos con `object-contain` (sin recorte).
- [x] `npm run lint` (backend + frontend) y `./scripts/run-all-tests.sh unit` pasan.

## 5. Verificación

- `cd backend && npm run lint && npm test`.
- `cd frontend && npm run lint && npm run build`.
- Manual: `/cuenta/negocios`, home (grid y pilas), `/negocios`, `/mapa`, página del negocio, carrito, panel admin y panel super.
