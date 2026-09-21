# Plan: gate de cobertura al agregar al carrito

> **Estado:** Implementado — commit `8046518` (repo `ecomdelivery`).

## 1. Contexto

Hoy se puede agregar al carrito sin conocer la ubicación del cliente: el backend calcula `in_range` en `storefrontService.decorate()` y devuelve `null` cuando no hay coordenadas, pero `useAddProductToCart` solo bloquea cuando `in_range === false`. Además, cada `useUserLocation()` tiene estado aislado, así que pedir la ubicación en un botón no refresca las queries de la home.

Se quiere que al agregar un producto, si no conocemos la ubicación, se solicite la geolocalización, se valide la cobertura contra el server y solo entonces se permita agregar. El registro se mantiene al final (checkout).

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Cuándo se pide la ubicación | Al agregar, si `in_range == null` |
| D2 | Si el usuario niega / no soporta | Bloquear el agregado con mensaje y permitir reintentar |
| D3 | Revalidación | Reusar `GET /businesses/:slug?lat&lng` (sin backend nuevo) |
| D4 | Estado de ubicación | Contexto compartido (`LocationProvider`) |
| D5 | Negocio sin coordenadas | Bloquear con mensaje específico (espejo del server) |
| D6 | Landing de marca | Neutral: no pide ubicación |

## 3. Cambios

- **Frontend**
  - `contexts/LocationContext.jsx` (nuevo): `LocationProvider` + `useLocation`, con la lógica actual de `useUserLocation` (persistencia `ecd_location`).
  - `main.jsx`: montar `LocationProvider`.
  - Migrar `HomePage`, `DirectoryPage`, `MapPage`, `BusinessPage` a `useLocation`; eliminar `hooks/useUserLocation.js`.
  - `hooks/useRangeGate.js` (nuevo): `ensureInRange(business)` + `pending` con guard anti doble-tap.
  - `utils/messages.js`: `LOCATION_REQUIRED_MESSAGE`, `BUSINESS_WITHOUT_LOCATION_MESSAGE`.
  - `useAddProductToCart`: async con gate.
  - `BusinessPage.addToCart`: async con gate.
  - `ProductStack` / `ProductRow`: deshabilitar mientras `pending`.
- **Backend**: sin cambios (`orderService.js` ya es autoritativo).

## 4. Criterios de aceptación

- [x] Sin ubicación + agregar → prompt nativo → en rango: agrega; fuera: bloquea; niega: bloquea y permite reintentar.
- [x] Con ubicación y fuera de rango → bloquea sin volver a pedirla.
- [x] Negocio cerrado → bloquea sin pedir ubicación.
- [x] Negocio sin coordenadas → bloquea con mensaje específico.
- [x] Doble tap → un solo agregado.
- [x] Carrito y registro sin cambios (registro en checkout).
- [x] `npm run lint` y `npm run build` del frontend pasan.

## 5. Verificación

- `cd frontend && npm run lint && npm run build`.
- Verificación manual del flujo (no hay runner de tests en frontend).
- Backend ya cubre `delivery_out_of_range` en `tests/integration/orders.test.js`.
