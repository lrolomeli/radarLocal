# Plan: quitar verificación de ubicación al pedir y avisar dirección requerida

> **Estado:** En implementación — código completo; pruebas automáticas pasan, pendiente verificación manual en navegador.

## 1. Contexto

Al confirmar un pedido se pide GPS y se valida que el cliente esté a ≤100 m de la dirección (`location_mismatch` / `current_location_required`). Se quiere eliminar esa comprobación: solo se exige tener un domicilio registrado y un pin en el mapa.

También se quiere quitar el modal automático de ubicación al abrir la app. En su lugar, la tienda se abre normalmente y muestra un aviso clickeable cuando falta domicilio/ubicación. Al continuar al checkout sin esos datos, aparece un modal con un botón para registrarlos.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Verificación al pedir | Se elimina el GPS de proximidad y el modal de mismatch |
| D2 | Requisito para pedir | Domicilio registrado + pin en el mapa |
| D3 | Dirección sin pin | Sigue rechazándose con `address_without_location` |
| D4 | Onboarding automático | Se elimina `LocationOnboardingGate` de `App.jsx` |
| D5 | Modal de ubicación | Se conserva para botones explícitos de `/negocios` y `/mapa` |
| D6 | Aviso en tienda | Texto clickeable, sin botón de cerrar, visible si falta cuenta o domicilio/pin |
| D7 | Click en tienda | Invitado → login/registro; logueado → `AddressWizard` |
| D8 | Carrito/checkout | Modal con CTA para agregar domicilio y coordenadas antes de continuar |
| D9 | Backend | Se conservan envío/rango por distancia dirección↔negocio |

## 3. Cambios

- `backend/src/services/orderService.js`: quitar `assertCustomerNearby`, constantes de proximidad y `proximity_radius_m` del quote.
- `frontend/src/pages/CheckoutPage.jsx`: quitar GPS, mismatch y confirmación condicionada; agregar guardia de dirección/pin.
- `frontend/src/pages/CartPage.jsx`: guardia al continuar sin dirección/pin.
- `frontend/src/components/address/AddressRequiredModal.jsx` (nuevo): modal con CTA.
- `frontend/src/pages/BusinessPage.jsx`: aviso clickeable e `AddressWizard` embebido.
- `frontend/src/App.jsx`: quitar `LocationOnboardingGate`.
- `frontend/src/components/location/LocationOnboardingGate.jsx`: eliminar.
- `frontend/src/utils/messages.js`: retirar mensaje de ubicación requerida; agregar mensaje del aviso.
- `backend/tests/integration/orders.test.js`: retirar casos de proximidad y actualizar payload.

## 4. Criterios de aceptación

- [x] Abrir la app sin ubicación no abre ningún modal automático.
- [x] Abrir una tienda sin cuenta/dirección muestra el aviso y permite navegar/agregar.
- [x] Invitado: click en aviso → login/registro.
- [x] Logueado sin dirección/pin: click en aviso → `AddressWizard`.
- [x] Carrito: al continuar sin dirección/pin aparece el modal con CTA.
- [x] Checkout: al confirmar sin dirección/pin aparece el mismo modal.
- [x] Con dirección + pin se puede pedir sin GPS y sin mismatch.
- [x] El backend crea el pedido sin `current_latitude/longitude`.
- [x] `address_without_location` sigue vigente.
- [x] Lint, build y tests pasan.

## 5. Documentación

- Mover `pending/order-location-verification.md` a `deprecated/`.
- Actualizar `docs/rules/design-rules.md`, `docs/file-inventory.md`, `docs/plans/README.md` y los planes de onboarding/logout que mencionan el gate automático.
