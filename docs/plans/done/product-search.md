# Plan: buscador de productos en la home

> **Estado:** Implementado — commit `9abee93` (repo `ecomdelivery`).

## 1. Contexto

La home del delivery (`frontend/src/pages/HomePage.jsx`) muestra el grid de negocios y pilas de productos, pero no permite buscar productos. El único `search` público filtra negocios por nombre (`listDirectory`); las pilas traen máx. 3 negocios × 5 productos. Se agrega un buscador de productos que abre un modal y lista coincidencias de distintos negocios.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | UX | Al tocar el buscador se abre un modal con input y resultados |
| D2 | Al tocar un resultado | Agrega 1 unidad al carrito y abre el negocio (`useAddProductToCart`) |
| D3 | Rango | Con ubicación filtra `in_range`; sin ubicación busca en todos |
| D4 | Alcance | Solo productos (nombre y descripción) |
| D5 | Título de la home | "Encuentra lo que buscas." |

## 3. Cambios

- **Backend**: `storefrontService.searchProducts` + `GET /api/businesses/products` (antes de `/:slug`); test de integración.
- **Frontend**: `storefrontService.searchProducts`; `components/storefront/ProductSearchModal.jsx`; `HomePage` con título y buscador; docs.

## 4. Criterios de aceptación

- [x] Tocar el buscador abre un modal con input enfocado y cierre con `Esc`/backdrop.
- [x] Con texto (debounce) lista productos coincidentes con su negocio; estados de carga, vacío y error.
- [x] Tocar un producto agrega 1 al carrito y abre el negocio.
- [x] Con ubicación solo aparecen negocios en rango; sin ubicación, todos.
- [x] `npm run lint` (backend + frontend), `npm run build` y `npm test` pasan.

## 5. Verificación

- `cd backend && npm run lint && npm test`.
- `cd frontend && npm run lint && npm run build`.
