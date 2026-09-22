# Plan: card de seguimiento de pedido (3 pasos) en la home

> **Estado:** Implementado — commit `f57945b` (repo `ecomdelivery`).

## 1. Contexto

Cuando un cliente hace un pedido no tiene forma de ver el avance en la pantalla de inicio: debe entrar a "Mis pedidos". Se quiere un card en la home que muestre, en 3 pasos, si el pedido fue aceptado, si el repartidor llegó a la tienda y si va camino al domicilio.

Estados reales del pedido (`orderRepository.js`, `db/migrations/order-flow.sql`): `pending → accepted → at_store → on_the_way → arrived → delivered` (+ `cancelled`, `unfulfilled`). El cliente ya se suscribe a sus pedidos por SSE (`user:<uid>`), y `useOrderEvents` invalida `["orders","mine"]`, pero ese hook no está montado en la home.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Pasos | 5: **Realizado**, **Aceptado**, **En la tienda**, **En camino**, **En la puerta** |
| D2 | `delivered` | No agrega paso; se muestra con la nota del estado |
| D3 | Pedidos mostrados | **Todos** los activos (`pending`, `accepted`, `at_store`, `on_the_way`, `arrived`) |
| D4 | Terminales | `delivered`, `cancelled` y `unfulfilled` **no se muestran** (desaparecen de inmediato; el no surtido sale al recibir feedback de falta de stock) |
| D5 | Código de entrega | Pequeño, arriba a la derecha (donde antes iba el badge de estado) |
| D6 | Datos | Reutilizar `GET /orders/mine` + filtro en cliente (sin endpoint nuevo) |
| D7 | Refresco | Montar `useOrderEvents` en la home (invalida `["orders","mine"]`) |
| D8 | Tap en el card | Todo el card es link a la página de detalle `/mis-ordenes/:id` |
| D9 | Detalle | Nueva `OrderDetailPage` (ruta privada) con stepper + `OrderCard` completo y acciones Modificar/Cancelar si `pending` |
| D10 | Estilo | Card compacto, sin badge de estado; cada status marca el paso **alcanzado** (no el siguiente) y el conector avanza a medio camino hacia el siguiente |
| D11 | Animación | Breathing en el **borde del card** (`.animate-breathe-border` en `index.css`) mientras está en curso; desactivada con `prefers-reduced-motion` |

## 3. Cambios

- **Frontend**:
  - Nuevo `components/orders/OrderTrackingCard.jsx` (stepper de 5 pasos compacto + breathing + código pequeño; props `to` y `showCode`).
  - Nuevo `pages/OrderDetailPage.jsx` (ruta `/mis-ordenes/:id`).
  - `components/orders/OrderStatusBadge.jsx`: etiquetas para `at_store`, `on_the_way`, `arrived`.
  - `pages/HomePage.jsx`: `useAuth` + `useQuery(["orders","mine"])` (solo con sesión) + `useOrderEvents`; un card por pedido activo enlazando al detalle.
  - `App.jsx` (ruta) y `components/layout/ClientLayout.jsx` (header del detalle).
  - `hooks/useOrderEvents.js`: invalida también `["orders","detail"]`.
  - `index.css`: keyframes `breathe`.
- **Docs**: `docs/rules/design-rules.md`, `docs/file-inventory.md`.

## 4. Criterios de aceptación

- [x] La home muestra un card compacto por cada pedido activo del cliente (solo con sesión).
- [x] El stepper de 5 pasos refleja el estado alcanzado (`pending/accepted/at_store/on_the_way/arrived`) con avance a medio camino y breathing en el borde del card.
- [x] El código de entrega se muestra pequeño arriba a la derecha.
- [x] Tocar el card navega a `/mis-ordenes/:id` con el detalle y acciones si está pendiente.
- [x] El card y el detalle se actualizan en vivo ante cambios de estado (SSE).
- [x] Al pasar a `delivered`, `cancelled` o `unfulfilled`, el card desaparece.
- [x] La animación se desactiva con `prefers-reduced-motion`.
- [x] `npm run lint` y `npm run build` (frontend) pasan.
