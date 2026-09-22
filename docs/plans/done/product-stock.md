# Plan: stock (inventario) por producto

> **Estado:** Implementado — commit `961cc1f` (repo `ecomdelivery`).

## 1. Contexto

No existía inventario: la única disponibilidad era el flag `products.available` (boolean), filtrado en el storefront (`storefrontService.js`) y validado al crear pedido (`orderService.js`). El plan original `docs/plans/done/ecomdelivery.md` documenta "No hay stock".

Se agrega inventario por producto con descuento al vender y reposición al cancelar, sin romper los productos existentes.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Tipo | `products.stock NUMERIC(10,3)` — soporta unidades fraccionarias (kg) como el resto de cantidades |
| D2 | Semántica | `NULL` = ilimitado (sin control); `0` = agotado. No rompe productos existentes |
| D3 | `available` | Se mantiene como switch manual, independiente del stock |
| D4 | Venta | Descuenta al crear; valida existencia; repone al cancelar/no surtido; ajusta al modificar |
| D5 | Storefront | Filtra `stock IS NULL OR stock > 0` (además de `available`) |
| D6 | CSV / quick edit | Incluidos (`stock` vacío = ilimitado) |
| D7 | Reposición | Snapshot `order_products.stock_tracked` para reponer solo lo descontado |
| D8 | Catálogo global | Las plantillas (`catalog_products`) no llevan stock; es por negocio |

## 3. Cambios

- **DB**: `migrations/product-stock.sql` (`products.stock`, `order_products.stock_tracked`), registrada en `db/setup.js`, reflejada en `init.sql`.
- **Backend**: `productRepository` (`stock` + `decrementStock`/`restoreStock`); `productService` (validación/limpieza/propagación/CSV); `storefrontService` (exponer y filtrar); `orderService` (validar/descontar/reponer/ajustar); `orderRepository` (`stock_tracked`); rutas `cancel`/`unfulfilled` pasan `req.tx`; `driverService.unfulfillOrder`.
- **Frontend**: `ProductForm`, `QuickEditModal`, `ProductsPage` (stock + "Agotado"), `ImportPage` (documenta columna), `ProductRow` (defensa "Agotado").
- **Tests**: factory `createProduct` con `stock`; casos en `orders.test.js` y `storefront-search.test.js`.

## 4. Criterios de aceptación

- [x] Migración idempotente; productos existentes quedan con `stock NULL` (ilimitado).
- [x] Admin fija stock decimal o vacío en formulario, quick edit y CSV (import/export).
- [x] Storefront oculta productos con stock 0; checkout rechaza existencia insuficiente (`insufficient_stock`).
- [x] Crear descuenta; cancelar/no surtido reponen; modificar ajusta; seguro ante concurrencia.
- [x] `./scripts/run-all-tests.sh unit` pasa.

## 5. Verificación

- `./scripts/run-all-tests.sh unit`.
- Manual: producto con stock 5 → pedido de 3 deja 2; pedido de 3 más falla; cancelar repone a 5; stock 0 desaparece del negocio.
