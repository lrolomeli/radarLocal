# Plan: ajustes del negocio en el panel del administrador

> **Estado:** Implementado — commit `5cbc8fd` (repo `ecomdelivery`).

## 1. Contexto

La edición de un negocio (nombre, slug, descripción, categoría, activo, rango, ubicación, horario) vivía en el panel del super admin (`/super/negocios/:id`). Se mueve al panel del administrador de negocio (`/admin/:businessId`) con tabs dedicadas; el super admin queda para crear (mínimo) y asignar.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Ubicación | Tabs nuevas en `/admin`: Horarios, Ubicación, URL, Envíos (+ Marca ampliada) |
| D2 | Super admin | Negocios solo crea (nombre, slug, descripción, categoría); se quita Editar |
| D3 | Campos del admin | Todos; el slug se valida contra otros negocios (409 al guardar) |
| D4 | Asignación | Se queda en `/super/usuarios` |
| D5 | Marca (tab) | Nombre, descripción, categoría, activo, logo/banner |

## 3. Cambios

- **Backend**: helper `helpers/business.js` (slugs reservados, categoría, validaciones); `listForUser`/`GET /admin/businesses` devuelven campos completos; nuevo `PUT /admin/businesses/:id` (tras `requireBusinessAccess`); se retira `PUT /admin/businesses/:id/brand` (queda solo para subir logo/banner).
- **Frontend admin**: `AdminLayout` con tabs Horarios/Ubicación/URL/Envíos; páginas `SchedulePage`, `LocationPage`, `UrlPage`, `ShippingPage`; `BrandPage` con categoría y activo; `adminService.updateBusiness`.
- **Frontend super admin**: `BusinessForm` create-only; `BusinessesPage` sin "Editar"; se retira la ruta `/super/negocios/:id`.
- **Docs**: `file-inventory.md`, `design-rules.md`.

## 4. Criterios de aceptación

- [x] El admin edita nombre, descripción, categoría, activo, logo/banner, horario, ubicación, URL y rango desde su panel.
- [x] El slug ocupado por otro negocio devuelve 409 y se muestra el error.
- [x] El super admin solo crea negocios (nombre, slug, descripción, categoría); no edita.
- [x] `npm run lint` (backend + frontend), `npm run build` y la batería (con el nuevo test) pasan.
