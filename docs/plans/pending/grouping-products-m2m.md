# Agrupadores many-to-many + selector de productos

> **Estado:** Implementado — pendiente de commit (mover a `done/` y agregar SHA).

## Contexto

El plan `done/product-groupings-and-variants.md` (commit `6b75dea`) implementó agrupadores con una relación **uno-a-muchos** (`products.grouping_id`): un producto pertenecía a un solo agrupador. La UI de admin solo permitía crear/editar/eliminar agrupadores (nombre + imagen) y asignar un producto a un agrupador desde el formulario de producto. No había forma de agregar varios productos a un agrupador desde el modal de agrupadores.

Se decidió migrar a **many-to-many**: un producto puede pertenecer a varios agrupadores. Además, se agrega un selector de productos en el modal de agrupadores (modal separado) y se elimina el campo "Agrupador" del formulario de producto.

## Decisiones

1. Nueva tabla intermedia `grouping_products (grouping_id, product_id)` con `ON DELETE CASCADE`; se migra (backfill) desde `products.grouping_id` y se elimina esa columna.
2. El selector de productos vive en un **modal separado** (`GroupingProductsModal`).
3. Al crear un agrupador se **abre automáticamente** el selector de productos.
4. Se elimina el select "Agrupador" de `ProductForm`: la pertenencia se gestiona solo desde el modal de agrupadores.
5. La API admin expone `grouping_ids` por producto en el storefront (no en el listado admin).
6. Se elimina el flag `deleteProducts` del endpoint DELETE de agrupadores (no se usaba; ahora las membresías se limpian por cascade y los productos no se borran).

## Fases

### Fase 0 — DB

- `migrations/grouping-products.sql`: crea `grouping_products`, backfill desde `products.grouping_id`, elimina la columna y su índice.
- `init.sql` actualizado (join table; sin `products.grouping_id`); migración registrada en `db/setup.js`.

### Fase 1 — Backend

- `groupingRepository`: conteo, listado y reemplazo de productos vía `grouping_products`.
- `productRepository`: `attachGroupingIds` (agrega `grouping_ids`), fuera `grouping_id` de `PRODUCT_FIELDS`.
- `productService`: fuera validación/mapping de `grouping_id`.
- `storefrontService`: `grouping_ids` en storefront, búsqueda, destacados y stacks; query de agrupadores por join.
- `routes/admin/groupings`: DELETE sin `deleteProducts`.

### Fase 2 — Frontend admin

- Nuevo `components/products/GroupingProductsModal.jsx` (buscador + checkboxes + guardar con `setProducts`).
- `GroupingFormModal`: botón de productos por fila y apertura automática tras crear.
- `ProductForm`: se elimina el campo "Agrupador" y su prop.
- `ProductsPage`: deja de pasar `groupings` a `ProductForm`.
- Se elimina `ui/GroupingCombobox.jsx` (código muerto).

### Fase 3 — Frontend storefront

- `BusinessPage` y `useAddProductToCart` usan `grouping_ids`.

### Fase 4 — Tests y docs

- `tests/integration/product-groupings.test.js` actualizado + test de producto en varios agrupadores y de producto ajeno.
- `docs/api-contract/groupings.md` y `docs/file-inventory.md`.

## Criterios de aceptación

- Admin crea un agrupador y de inmediato elige productos existentes (sin salir del flujo).
- Un producto puede estar en varios agrupadores simultáneamente.
- El storefront agrupa correctamente y no agrega directo productos agrupados.
- Migración con backfill sobre datos existentes.
- `npm run lint` en 0 warnings y la batería de pruebas en verde.

## Riesgos

- `DROP COLUMN products.grouping_id` es destructivo; el backfill corre antes de eliminar.
- Vistas de orden/carrito (`variant_label`) no se ven afectadas.
