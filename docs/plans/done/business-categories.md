# Plan: categorías (giro) de negocio y pills en `/negocios`

> **Estado:** Implementado — commit `17e159a` (repo `ecomdelivery`).

## 1. Contexto

`businesses` no tenía categoría/giro. `categories` es por negocio (categorías de productos) y `catalog_products.category_name` es del catálogo global. Para filtrar el directorio público con pills hacía falta agregar el concepto al negocio.

## 2. Objetivo

Pills de categoría debajo del buscador en `/negocios`, con filtrado en cliente, y la categoría gestionable por el super admin.

## 3. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Modelo | Columna `businesses.category VARCHAR(40)` con lista fija en código |
| D2 | Categorías | abarrotes, frutas-verduras, carnes, panaderia, bebidas, farmacia, restaurantes, otros |
| D3 | Filtrado | Cliente, sobre el directorio ya cargado |
| D4 | Sin categoría | Solo aparece en la pill "Todas" (no hay pill "Otros" automática; `otros` es una categoría explícita) |

## 4. Cambios

- Migración `backend/db/migrations/business-category.sql` + registro en `db/setup.js`.
- `frontend/src/utils/businessCategories.js` (lista + `categoryLabel`).
- `businessRepository` (`BUSINESS_FIELDS`), `routes/super/businesses.js` (crear/editar), `storefrontService.listDirectory` (payload).
- `BusinessForm.jsx` (select de categoría) y `DirectoryPage.jsx` (pills + filtro).
- Docs: `file-inventory.md`, `design-rules.md`.

## 5. Criterios de aceptación

- [x] El super admin asigna categoría a un negocio.
- [x] `/negocios` muestra pills de las categorías presentes, con "Todas" primero.
- [x] Elegir una pill filtra la lista (combinado con el buscador).
- [x] Negocios sin categoría solo aparecen en "Todas".
- [x] `npm run lint` (backend + frontend), `npm run build` y la batería de tests pasan.
