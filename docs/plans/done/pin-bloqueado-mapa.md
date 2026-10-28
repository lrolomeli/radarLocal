# Plan: pin bloqueado por defecto en mapas de domicilio

> **Estado:** Implementado — commit `d13f3b0`.

## 1. Contexto

Al agregar o editar un domicilio, el mapa responde al scroll y a los gestos táctiles. En formularios largos (alta de negocio y tab Ubicación) esto provoca que la ubicación se mueva sin querer. Se quiere que el mapa permanezca bloqueado hasta que la persona pulse **Editar pin**, y que al terminar pulse **Listo** para volver a bloquearlo.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Alcance | `AddressWizard`, `BusinessCreateForm` y `LocationPage` (tab Ubicación del negocio) |
| D2 | Estado inicial | Bloqueado si ya hay pin; en AddressWizard sin pin se entra en edición para colocarlo |
| D3 | Alta de negocio | El mapa inicia bloqueado incluso sin coordenadas; requiere pulsar **Editar pin** |
| D4 | Confirmación | Botón **Listo** vuelve a bloquear el mapa |
| D5 | Pin sin coordenadas | Se oculta/atenúa cuando el mapa está bloqueado y no hay pin |
| D6 | Mover pin | Solo actualiza `latitude`/`longitude`; no re-ejecuta geocodificación inversa |
| D7 | Backend/DB | Sin cambios |

## 3. Cambios

- `frontend/src/shared/MapSection.jsx`: props `pinLocked`, `pinEditing`, `onEditPin`, `onDoneEditPin`; overlays **Editar pin** / **Listo**; desactivar gestos y zoom al bloquear; ocultar el pin si no hay coordenadas.
- `frontend/src/components/address/AddressWizard.jsx`: estado `pinEditing`; entrada al mapa bloqueada si ya hay pin; `handlePinChange` solo guarda coordenadas; eliminar el temporizador de geocodificación inversa.
- `frontend/src/shared/BusinessCreateForm.jsx`: bloqueo inicial, desbloqueo explícito, validación al pulsar **Listo**.
- `frontend/src/pages/admin/LocationPage.jsx`: mismo patrón de bloqueo/edición.
- `docs/file-inventory.md`, `docs/plans/pending/address-location-first.md` y `docs/plans/README.md`.

## 4. Criterios de aceptación

- [x] El scroll sobre un mapa bloqueado no mueve la ubicación.
- [x] **Editar pin** desbloquea el mapa y **Listo** lo vuelve a bloquear.
- [x] Sin coordenadas, el pin central no se muestra mientras el mapa está bloqueado.
- [x] Alta de negocio sin pin no permite guardar.
- [x] AddressWizard conserva GPS/Places y permite guardar con el pin bloqueado.
- [x] Mover el pin no modifica calle, número, colonia, ciudad ni CP.
- [x] `npm run lint` y `npm run build` pasan.

## 5. Documentación

- Actualizar `address-location-first.md`: mover el pin ya no refresca el domicilio.
- Actualizar `file-inventory.md` con el nuevo comportamiento de `MapSection`.
- Agregar el plan al índice de `docs/plans/README.md`.
