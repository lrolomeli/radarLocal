# Plan: registro de domicilio con ubicación primero

> **Estado:** En implementación — código completo; pendiente verificación manual con Places API habilitada.

## 1. Contexto

El `AddressWizard` actual pide primero la dirección (búsqueda + campos) y después el mapa. Se quiere invertir el flujo: primero ubicación, luego autorelleno del domicilio, edición manual y confirmación del pin. Si no hay ubicación, el flujo cae a captura paso a paso con búsqueda de calle/número y CP.

Además, una dirección nueva **no debe tener coordenadas por defecto**: solo se fijan por acción explícita (GPS, sugerencia de Places o pin en el mapa). El pin es obligatorio para guardar.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Alcance | Reemplaza `AddressWizard` en Mi cuenta, Mis direcciones, Checkout, Modificar pedido, tienda y carrito |
| D2 | Orden | 1) Ubicación · 2) Domicilio (calle/número/CP → colonia/otros) · 3) Mapa |
| D3 | Sin GPS | Se continúa al paso 2 sin coordenadas; el pin se coloca en el paso 3 |
| D4 | Autorelleno | Reverse geocoding refresca calle/número/CP/colonia/ciudad al elegir GPS/sugerencia; preserva etiqueta, interior y notas; no borra valores no devueltos. Mover el pin solo actualiza coordenadas |
| D5 | Sugerencias | Google Places Autocomplete restringido a Jalisco |
| D6 | CP | Al completar 5 dígitos se consultan colonias automáticamente |
| D7 | Coordenadas | Sin valores por defecto; solo GPS explícito, sugerencia de Places o pin |
| D8 | Pin obligatorio | No se guarda una dirección sin pin |
| D9 | Edición | Si la dirección ya tiene coordenadas, inicia en paso 2 y conserva los datos |
| D10 | Backend/DB | Sin cambios; se conserva `address_without_location` |

## 3. Cambios

- `frontend/src/config.js`: `JALISCO_BOUNDS` y `JALISCO_NAME`.
- `frontend/src/utils/geocoding.js`: exportar parser de componentes, `reverseGeocodeAddress` y filtro Jalisco para texto.
- `frontend/src/services/addressService.js`: exponer `reverseGeocode`.
- `frontend/src/shared/AddressSearch.jsx`: Places Autocomplete (New) con `includedRegionCodes: ["mx"]`, `locationRestriction` de Jalisco, session token y parseo a campos.
- `frontend/src/shared/AddressFields.jsx`: quitar `readOnly` de ciudad/colonia, auto-lookup de CP y orden de campos del wizard.
- `frontend/src/shared/MapSection.jsx`: prop `onPinChange` para interacción real del usuario, sin loops.
- `frontend/src/components/address/AddressWizard.jsx`: flujo de 3 pasos, sin coordenadas por defecto, reverse geocoding, pin obligatorio.
- `frontend/src/utils/addressFields.js`: arreglo de campos del wizard.

## 4. Criterios de aceptación

- [x] Dirección nueva inicia sin `latitude/longitude`.
- [x] GPS exitoso → reverse geocoding → campos editables.
- [x] Sin GPS → paso 2 manual; CP muestra colonias; paso 3 permite colocar pin.
- [x] Sugerencia de Places llena campos y coordenadas.
- [x] Mover el pin solo actualiza las coordenadas; el domicilio se autorellena por GPS/Places.
- [x] No se puede guardar sin pin.
- [x] Editar una dirección existente inicia en paso 2.
- [x] Places y geocoding filtran Jalisco.
- [x] `npm run lint` y `npm run build` pasan.

## 5. Prerrequisito

Habilitar **Places API (New)** en Google Cloud para la API key usada por el frontend. Si no está habilitada, la captura manual sigue funcionando.
