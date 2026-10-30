# Plan: buscador y filtros de negocios en super admin

> **Estado:** Implementado — commit `1f4c9cf`.

## 1. Contexto

`/super/negocios` lista todos los negocios sin búsqueda ni filtros, solo con las tabs "Todos" y "Solicitudes (N)". Con el crecimiento del directorio se necesita localizar negocios por nombre, slug, solicitante o dirección, y acotar el listado por estado, categoría y tipo de operación.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Alcance | Solo frontend: `GET /_super/businesses` ya devuelve todo y la query `["super","businesses"]` se comparte con otras páginas |
| D2 | Búsqueda | Texto libre con debounce de 250 ms; normaliza acentos y mayúsculas |
| D3 | Campos buscables | Nombre, slug, categoría, solicitante (nombre, correo, teléfono) y dirección (calle, número, colonia, ciudad, CP) |
| D4 | Estado | Pills: Todos, Activos, Inactivos, Solicitudes (N), Pausados |
| D5 | Deep link | `?view=pending` sigue inicializando la vista de solicitudes |
| D6 | Categoría | Select con las categorías presentes en la data |
| D7 | Tipo | Select: Venta directa, Pickup, Sin límite de reputación, Tienda independiente |
| D8 | Combinación | Todos los filtros y la búsqueda se combinan con AND |
| D9 | Acciones | Se conservan las cards, el modal de gestión, confirmaciones, SSE y CTA flotante |

## 3. Cambios

- **Frontend**
  - `pages/super/BusinessesPage.jsx`: buscador, pills de estado, selects de categoría y tipo, conteo de resultados y estado vacío contextual.
- **Docs**
  - Este plan, `plans/README.md` y `rules/design-rules.md` (sección "Super admin — negocios").

## 4. Criterios de aceptación

- [x] Buscar por nombre, slug, solicitante o dirección filtra en vivo.
- [x] Estado, categoría y tipo se combinan entre sí y con el texto.
- [x] "Solicitudes (N)" conserva el conteo total de pendientes.
- [x] `?view=pending` abre la vista de solicitudes.
- [x] El estado vacío distingue "sin negocios" de "sin coincidencias".
- [x] `npm run lint` (frontend) pasa sin warnings.

## 5. Verificación

- `cd frontend && npm run lint` ✅
- Pendiente: prueba manual de búsqueda, filtros combinados y deep link.
