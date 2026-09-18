# Plan: número interior y notas en direcciones de cliente

> **Estado:** Implementado — commit `cca64ee` (repo `ecomdelivery`).

## 1. Contexto

`addresses` solo tiene `label, street, ext_num, colonia, city, zip, latitude, longitude, is_active`. Se agregan **número interior** (`int_num`) y **notas** (`notes`) a las direcciones de cliente.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Alcance | Solo direcciones de cliente (no las de negocio) |
| D2 | Notas | Textarea (multilínea), máx. 300 |
| D3 | Obligatoriedad | Ambas opcionales |
| D4 | Visibilidad de notas | Repartidor (entrega activa) y checkout; en el cliente solo se guardan/editan |

## 3. Cambios

- Migración `backend/db/migrations/address-int-num-notes.sql` + registro en `db/setup.js`.
- `addressRepository` (campos create/update), `routes/profile.js` (validación), `orderRepository` (`ORDER_SELECT`).
- `utils/addressFields.js` (`int_num`, `notes`; `BUSINESS_ADDRESS_FIELDS` los excluye), `shared/AddressFields.jsx` (multiline), `AddressWizard` (`EMPTY`).
- Mostrar `int_num` en las direcciones; `notes` en checkout y en la entrega activa del repartidor.

## 4. Criterios de aceptación

- [x] Se capturan y guardan `int_num` y `notes` en direcciones de cliente.
- [x] `int_num` aparece en los textos de dirección (Mis direcciones, checkout, pedidos, repartidor).
- [x] `notes` se ve en el checkout y en la entrega activa del repartidor.
- [x] Las direcciones de negocio no cambian.
- [x] `npm run lint`, `npm run build` y la batería pasan.
