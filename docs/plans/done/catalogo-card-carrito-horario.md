# Plan: card único de producto y agregar al carrito sin bloquear por horario/rango

> **Estado:** Implementado — commit `6eb3d13`.

## 1. Contexto

En el catálogo de cada negocio (`BusinessPage`), los cards de producto (`ProductRow`) tienen dos comportamientos distintos: los productos con variantes muestran un botón **"Elegir opciones"** que abre el `ProductSheet`, mientras que los productos sin variantes muestran un editor de cantidad + botón "+" que agrega directo. Se quiere **unificar el flujo**: que todos los cards tengan un único botón **"Agregar al carrito"** que abra el modal estándar, donde se elige cantidad, opciones y nota.

Además, hoy agregar al carrito está bloqueado fuera de horario (`is_open`) y fuera de rango (`useRangeGate`). Se quiere permitir **agregar productos en todo momento** (tienda, home y buscador) y bloquear únicamente la **creación de la orden**, avisando con un toast informativo al agregar cuando el negocio está cerrado o el cliente está fuera de rango.

Esta decisión reemplaza el "gate de carrito" descrito en `pending/location-onboarding-modal.md` (la ubicación ya no se pide al agregar, solo al confirmar el pedido).

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Card de producto | Un solo botón full-width "Agregar al carrito" que abre `ProductSheet` para todos los productos (con o sin variantes) |
| D2 | Cantidad | Se elimina el `QuantityEditor` del card; la cantidad se elige dentro del `ProductSheet` |
| D3 | Cantidad negativa | El card ya no maneja cantidades (`quantities` state fuera) |
| D4 | Productos agotados | No se pueden agregar: botón del card y confirm del sheet deshabilitados |
| D5 | Fuera de horario | Sí se agrega; toast informativo. La orden queda bloqueada |
| D6 | Fuera de rango | Sí se agrega; toast informativo. La orden queda bloqueada |
| D7 | Sin ubicación conocida | No se pide al agregar; se pide al confirmar el pedido en checkout |
| D8 | Prioridad del toast | Cerrado > fuera de rango > éxito |
| D9 | Tipo de toast informativo | `info` (neutro, no bloqueante) |
| D10 | GroupingPicker | Elegir una presentación siempre abre el `ProductSheet` |
| D11 | Home y buscador | Siguen agregando al carrito; ahora también fuera de horario vía `useAddProductToCart` |
| D12 | Bloqueo de orden | Sin cambios de backend: `validateAndPrice` ya rechaza `outside_hours` y `delivery_out_of_range`; en `CheckoutPage` el `quote` falla y deshabilita "Confirmar pedido" |
| D13 | `useRangeGate` | Queda sin usos al no gatear el agregado; se elimina el hook |

## 3. Cambios

- **Frontend**
  - `utils/messages.js`: `BUSINESS_CLOSED_CAN_ADD_MESSAGE` y `OUT_OF_RANGE_CAN_ADD_MESSAGE`.
  - `components/storefront/ProductRow.jsx`: quitar `QuantityEditor`, `unit` y prop `disabled`; botón único "Agregar al carrito" → `onOpen`, deshabilitado solo por agotado.
  - `pages/BusinessPage.jsx`: quitar estado `quantities`/`quantityOf`/`setQuantity` y `useRangeGate`; `ProductRow` solo recibe `onOpen`; `addToCart` síncrono con toast por prioridad; `handlePickerSelect` siempre abre el sheet; actualizar copy del banner de cerrado.
  - `hooks/useAddProductToCart.js`: quitar `useRangeGate`/`pending` y el early-return por horario; agregar y luego toast por prioridad.
  - `pages/HomePage.jsx`, `components/storefront/ProductStack.jsx`, `components/storefront/ProductSearchModal.jsx`: quitar `pending`/`adding`/`disabled` (el agregado ya es síncrono).
  - Eliminar `hooks/useRangeGate.js`.
- **Backend**: sin cambios.
- **Docs**: actualizar `docs/rules/design-rules.md` (card único y cobertura al agregar).

## 4. Criterios de aceptación

- [x] Todos los cards del catálogo muestran un único botón "Agregar al carrito" que abre el `ProductSheet`.
- [x] El `ProductSheet` funciona para productos sin variantes (cantidad + nota + confirm).
- [x] Productos agotados no se pueden agregar (card y sheet deshabilitados).
- [x] Con el negocio cerrado se agrega al carrito y aparece el toast de cerrado; la orden no se puede crear.
- [x] Fuera de rango se agrega al carrito y aparece el toast de rango; la orden no se puede crear.
- [x] Si está cerrado y fuera de rango, el toast prioriza "cerrado".
- [x] Sin ubicación conocida, agregar no abre el modal de ubicación; la ubicación se pide al confirmar el pedido.
- [x] `GroupingPicker` siempre abre el `ProductSheet`.
- [x] Home (product stacks) y buscador siguen agregando al carrito, incluso fuera de horario.
- [x] `npm run lint` y `./scripts/run-all-tests.sh unit` pasan.

## 5. Verificación

- Manual: catálogo con negocio cerrado, fuera de rango, agotado y sin ubicación; home y buscador.
- `frontend`: `npm run lint` + build según `scripts/run-all-tests.sh`.
