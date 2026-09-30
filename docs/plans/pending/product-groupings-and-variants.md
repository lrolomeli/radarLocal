# Agrupadores + Atributos/Variantes de productos

> **Estado:** Implementado — pendiente de commit. Listo para mover a `done/` con el SHA.
> Lint (backend y frontend) en 0 warnings; backend Jest 177/177; build de frontend OK.

## Contexto

`ecomdelivery` es una copia adaptada de gs-ecom sobre **una sola DB multi-negocio** (`business_id`), sin schemas por tenant. El port inicial (§11 de `done/ecomdelivery.md`) dejó fuera agrupadores, atributos/variantes y combos.

En gs-ecom existen:

- **Agrupadores** (`groupings`): entidad independiente (`name`, `image`) con `products.grouping_id`. API `/admin/groupings`, UI admin (`GroupingFormModal`, `GroupingCombobox`) y selector de cliente (`GroupingPicker`). Completa.
- **Atributos/variantes** (`product_option_types` + `product_option_values`): opciones descriptivas (ej. Talla, Color) que producen un `variant_label` ("Tamaño: Grande · Color: Azul") en carrito y órdenes. Backend y selector de cliente completos; la UI de admin fue removida en `c834abb9`.
- **Combos/packs**: fuera de alcance de este plan.

## Decisiones

1. `groupings` con scope `business_id` (no por schema).
2. El modal de agrupador **no** auto-crea productos "por pieza/kilo" (depende de `variable_price`/`show_price`, inexistentes en ecomdelivery). Solo agrupa productos existentes.
3. Sin setting `show_grouped`: un producto con `grouping_id` se agrupa. Se podrá añadir toggle después.
4. El carrito usa **clave de línea `product_id + variant_label`** en vez de solo `product_id`.
5. El cliente ve los agrupadores como modal **"Elige una presentación"**; los productos con opciones se agregan desde un bottom-sheet.

## Fases

### Fase 0 — DB

- `migrations/groupings.sql`: tabla `groupings` (`business_id` FK), `products.grouping_id`, índice.
- `migrations/product-options.sql`: `product_option_types`, `product_option_values` + índices.
- `migrations/order-variant-label.sql`: `order_products.variant_label`.
- `init.sql` actualizado para instalaciones nuevas; las 3 migraciones registradas en `db/setup.js`.

### Fase 1 — Backend agrupadores

- `src/repositories/groupingRepository.js` (scope `business_id`).
- `src/services/groupingService.js` (imagen vía `saveImageFile(..., business.slug, "productos")`).
- `routes/admin/groupings.js` + montaje en `routes/admin/index.js`.
- `productRepository` (`grouping_id` en `PRODUCT_FIELDS`), `productService` (validación/limpieza).
- `storefrontService.getStorefront` devuelve `groupings` y `grouping_id`.

### Fase 2 — Backend opciones/variantes

- `productRepository`: `findOptionsByProductId`, `replaceOptions`, helper para adjuntar `options`.
- `productService`: parsea `options` (JSON string o array) en create/update.
- `storefrontService`: adjunta `options` a los productos.

### Fase 3 — Backend órdenes

- `orderRepository.insertItems` + `ORDER_SELECT` con `variant_label`.
- `orderService.validateAndPrice` propaga `variant_label` (sin afectar precio).

### Fase 4 — Frontend admin

- `services/groupingService.js`, `ui/GroupingCombobox.jsx`, `components/products/GroupingFormModal.jsx`.
- `components/products/ProductForm.jsx`: campo Agrupador + editor de Variantes/Opciones.
- `services/productService.js`: serializa `options`/`grouping_id`.
- `pages/admin/ProductsPage.jsx`: gestión de agrupadores.

### Fase 5 — Frontend cliente

- `components/storefront/ProductSheet.jsx` y `GroupingPicker.jsx`.
- `pages/BusinessPage.jsx`: agrupadores + sheet de opciones.
- `contexts/CartContext.jsx`: `variantLabel` + claves de línea; `CartItemRow`, `CheckoutPage`, `OrderCard`, `ModifyOrderModal`.
- `ProductStack`, `ProductSearchModal`, `useAddProductToCart`: no agregar directo productos con opciones.

### Fase 6 — Tests y docs

- Backend: agrupadores CRUD, productos con `options`, orden con `variant_label`.
- Frontend: `ProductSheet`, `GroupingPicker`, dedup del carrito.
- `docs/api-contract/groupings.md`; inventario y `AGENTS.md`.

## Criterios de aceptación

- Admin crea/edita/elimina agrupadores con imagen y asigna productos.
- Admin define opciones (tipos y valores) por producto.
- Cliente elige presentación en agrupadores y opciones en productos.
- `variant_label` viaja carrito → orden → vistas (cliente/admin/super/repartidor).
- `npm run lint` en 0 warnings y la batería de pruebas en verde.

## Riesgos

- Migración de claves del carrito (compatibilidad con `localStorage` existente).
- `groupings`/`options` tocan varias vistas de orden; se centraliza en `OrderCard`.
