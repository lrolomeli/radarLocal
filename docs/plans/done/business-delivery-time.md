# Tiempo de entrega estimado por negocio

## Contexto

Al ordenar, el cliente no tiene forma de saber que el tiempo de entrega puede variar
según el negocio. Se necesita un campo informativo **configurable por negocio** que el
cliente vea en la página del negocio, el carrito y el checkout.

Hoy la tabla `businesses` no tiene ningún campo de tiempo/ETA (ver `backend/db/init.sql:31`).

## Decisiones

- **Campo:** `delivery_time_estimate` — `VARCHAR(120)`, texto libre, nullable.
  - Texto libre permite "30-45 min" o "puede tardar más de lo habitual".
  - Vacío/`NULL` = no se muestra nada.
- **No afecta** cálculos, validaciones ni flujo de pedido: es puramente informativo.
- **Editan:** admin del negocio (panel admin) y super admin (alta y update).
- **Se muestra en:** página del negocio, carrito y checkout.

## Cambios

### Backend
- Migración `backend/db/migrations/business-delivery-time.sql` + registro en `backend/db/setup.js`.
- Columna en `backend/db/init.sql` para instalaciones nuevas.
- `backend/helpers/business.js`: `cleanDeliveryTime(value)` y validación de longitud.
- `backend/src/repositories/businessRepository.js`: `BUSINESS_FIELDS` + proyección `listForUser`.
- `backend/routes/admin/business.js` y `backend/routes/super/businesses.js`: aceptar/sanitizar.
- `backend/src/services/storefrontService.js`: exponerlo en `getStorefront` (fuente de tienda y carrito).

### Frontend
- `frontend/src/contexts/CartContext.jsx`: snapshot del negocio.
- `frontend/src/pages/admin/ShippingPage.jsx`: input de texto.
- `frontend/src/pages/super/BusinessForm.jsx`: campo en el alta.
- `frontend/src/pages/BusinessPage.jsx`, `CartPage.jsx`, `CheckoutPage.jsx`: mostrar la nota.

## Criterios de aceptación

- El admin edita el texto en la pestaña **Envíos** y persiste.
- El super admin puede setearlo al crear y al actualizar.
- El cliente lo ve en la página del negocio, el carrito y el checkout.
- Campo vacío no muestra nada.
- `npm run lint` sin warnings y pruebas en verde.

## Estado

> **Estado:** Implementado — commit `e7e2061`
