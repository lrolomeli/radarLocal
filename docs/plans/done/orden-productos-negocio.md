# Plan: orden manual de productos del negocio

> **Estado:** Implementado — commit `b4ff0bc`.

## 1. Contexto

El admin del negocio necesita controlar en qué orden se muestran sus productos en
la tienda. Hoy el orden no es editable: tanto el panel como el storefront ordenan
por `is_featured DESC, name` (`backend/src/repositories/productRepository.js:42`,
`backend/src/services/storefrontService.js:282`). No existe columna de orden.

Se agrega una pestaña **"Orden"** con la lista de productos y botones **subir/bajar**
para reordenarlos manualmente.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Superficie | Nueva pestaña **"Orden"** en el panel del negocio (`/admin/:businessId/orden`) |
| D2 | Alcance | Orden **global por negocio** (una sola lista). Mover productos también reordena las secciones de categoría en la tienda (por primera aparición en `BusinessPage.jsx:71-88`) |
| D3 | Destacados | El **orden manual manda**; `is_featured` queda solo como insignia visual (se quita de los `ORDER BY`) |
| D4 | Interacción | Botones **subir/bajar** (sin librería de drag-and-drop) |
| D5 | Persistencia | Optimista: al mover se guarda de inmediato vía endpoint dedicado; botones bloqueados mientras guarda |
| D6 | Productos nuevos | Se agregan al final (`MAX(display_order)+1` por negocio) |

## 3. Cambios

### Backend
- `db/migrations/product-display-order.sql` (nueva): columna `display_order INTEGER NOT NULL DEFAULT 0`, backfill determinista por negocio (`ROW_NUMBER() OVER (PARTITION BY business_id ORDER BY is_featured DESC, name, id) - 1`) e índice `(business_id, display_order, id)`.
- `db/init.sql`: columna + índice para instalaciones nuevas.
- `db/setup.js`: registrar la migración.
- `src/repositories/productRepository.js`: `display_order` en `PRODUCT_FIELDS`; auto-asignación en `create`; nueva `reorder`; `findAll` ordena por `display_order, id`.
- `routes/admin/products.js`: `PUT /businesses/:id/products/order` (registrado antes de `PUT .../products/:productId`).
- `src/services/storefrontService.js`: `getStorefront`, `listProductStacks` y `searchProducts` ordenan por `display_order, id`. `listFeatured` sin cambios.
- `src/repositories/groupingRepository.js`: `findProductsInGrouping` ordena por `display_order, id`.

### Frontend
- `services/productService.js`: `reorder(businessId, ids)`.
- `pages/admin/ProductOrderPage.jsx` (nueva): lista con botones subir/bajar, reorden local optimista, persistencia y toasts.
- `pages/admin/AdminLayout.jsx`: tab "Orden" (`icon: ArrowUpDown`).
- `App.jsx`: ruta `:businessId/orden`.

### Docs
- `docs/file-inventory.md`: página y tab nuevos.

## 4. Criterios de aceptación

- [ ] En `/admin/:id/orden` se ve la lista con botones subir/bajar; los extremos quedan deshabilitados.
- [ ] Mover un producto y recargar la tienda refleja el nuevo orden (incluido el orden de secciones de categoría).
- [ ] Un destacado respeta la posición manual pero conserva su insignia.
- [ ] Productos nuevos (manual, CSV, catálogo, IA) se agregan al final.
- [ ] `backend npm run lint` + Jest y `frontend npm run lint && npm run build` pasan.

## 5. No-goals

- Reordenar por categoría (solo global).
- Drag-and-drop.
- Persistir orden en CSV export/import.
- Reordenar destacados globales de la home.
