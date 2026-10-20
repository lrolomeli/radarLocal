# Plan: pedidos del super admin — resumen, búsqueda y detalle

> **Estado:** Implementado — commit `57d5c45` (repo `ecomdelivery`).

## 1. Contexto

`/super/ordenes` renderiza un `SuperOrderCard` completo por pedido (~500px): cliente, repartidor,
comercio, productos, totales y acciones. Con pocos pedidos la vista ya es pesada; al crecer no escala.
Además `GET /_super/orders` devuelve **todas** las órdenes con `json_agg` de productos y no tiene
búsqueda, filtro de negocio, rango de fechas ni paginación.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Listado | Filas compactas tipo tabla (4 columnas) sin scroll horizontal. |
| D2 | Detalle | Página dedicada `/super/ordenes/:id` con `SuperOrderCard` completo. |
| D3 | Búsqueda | Server-side por #pedido, cliente (nombre/teléfono/email), negocio y repartidor. |
| D4 | Filtros | Estado (pills actuales), negocio y rango de fechas (`from`/`to`). |
| D5 | Volumen | Paginación incremental de 20 con “Cargar más”. |
| D6 | Deep links | `/super/ordenes?order=:id` redirige al detalle; `appLinks` usa la ruta nueva. |
| D7 | Performance | Query ligera sin `json_agg`; el detalle se carga bajo demanda. |

## 3. Backend

- `orderRepository.js`:
  - `findForSuper(db, filtros)` con joins a `businesses`, `users` (cliente), `users`/`drivers` (repartidor),
    sin productos; campos: `id`, `order_number`, `status`, `created_at`, `items_count`, `total`,
    `payment_method`, negocio (`id`, `name`, `slug`) y cliente/repartidor (nombre, teléfono).
  - `countForSuper(db, filtros)` con el mismo `FROM`/`WHERE`.
  - Búsqueda `ILIKE` sobre número, nombre completo del cliente, teléfono, email, negocio y nombre completo
    del repartidor.
  - Fechas: `created_at >= from::date` y `created_at < to::date + interval '1 day'`.
  - `ORDER BY o.created_at DESC, o.id DESC`; `limit` default 20 (máx. 100) y `offset`.
- `routes/super/orders.js`: parser de `q`, `business_id`, `from`, `to`, `limit`, `offset`; respuesta
  `{ orders, total, limit, offset, has_more }`.
- `orderEvents.js`: `serializeOrderSummary`.
- Migración `orders-created-index.sql`: índice `(created_at DESC, id DESC)`.
- Tests de integración: búsqueda por número/teléfono/negocio/repartidor, filtro por negocio, rango de
  fechas, paginación y envelope.

## 4. Frontend

- `pages/super/OrdersPage.jsx`: búsqueda con debounce, pills de estado, selector de negocio, fechas,
  header de columnas, filas resumidas enlazadas al detalle, `useInfiniteQuery` + “Cargar más”, skeletons,
  estado vacío y contador.
- `pages/super/OrderDetailPage.jsx` (nuevo): `GET /_super/orders/:id`, “Volver a órdenes”, `SuperOrderCard`,
  acciones Aceptar / Entregado / No surtido y refresco de queries.
- `App.jsx`: ruta `ordenes/:id`.
- `services/orderService.js`: `superList` con nuevos parámetros y `superGet(id)`.
- `helpers/appLinks.js`: enlace de Telegram al detalle.

## 5. Criterios de aceptación

- [ ] El listado no carga productos ni contactos completos de cada pedido.
- [ ] Búsqueda, filtros y paginación funcionan combinados y reinician el offset.
- [ ] “Cargar más” agrega páginas sin duplicar.
- [ ] Tocar una fila abre el detalle completo; las acciones funcionan.
- [ ] Los deep links de Telegram abren el pedido correcto.
- [ ] Lint backend/frontend, tests backend y build frontend pasan.
