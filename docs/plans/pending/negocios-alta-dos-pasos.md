# Plan: alta de negocios en dos pasos

> **Estado:** Implementado — pendiente de commit.

## 1. Contexto

El alta de negocios (super admin y autoservicio) comparte `BusinessCreateForm`, que
hoy recaba datos, marca, ubicación, horario y envíos en un solo formulario largo.
El objetivo es reducir la captura inicial a dos pasos y solo los datos necesarios
para crear el negocio: nombre, slug, categoría, domicilio y ubicación con pin.
Marca, descripción, horario y envíos se configuran después desde el panel.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Alcance | Aplica a ambos altas (super admin y autoservicio) |
| D2 | Paso 1 | Nombre, URL/slug y categoría; los tres obligatorios |
| D3 | Paso 2 | Domicilio completo y pin en el mapa; obligatorios |
| D4 | Domicilio | Calle, número exterior, colonia, ciudad y código postal |
| D5 | Datos omitidos | Descripción, logo, banner, horario y envíos no se piden al crear |
| D6 | Backend | `validateNewBusiness` exige categoría, domicilio y coordenadas |
| D7 | Valores por defecto | Descripción vacía, horario deshabilitado, envíos por defecto |

## 3. Frontend

### `frontend/src/shared/BusinessCreateForm.jsx`

- Agregar estado `step` (1 y 2) e indicador “Paso X de 2”.
- Paso 1: nombre, slug autogenerado, categoría obligatoria y botón “Continuar”.
- Paso 2: `AddressSearch`, `AddressFields` y `MapSection`; botones “Atrás” y submit.
- Quitar descripción, marca, horario, envíos e imágenes del formulario.
- `onSubmit(payload)` recibe solo `{ name, slug, category, address }`.
- Validar cada paso antes de avanzar/enviar y conservar el estado al retroceder.

### Wrappers

- `NewBusinessPage.jsx` y `BusinessForm.jsx`: eliminar `uploadBusinessImages`,
  warnings de imágenes y adaptar `create(payload)`.
- Ajustar los textos introductorios al flujo de dos pasos.

## 4. Backend

### `backend/helpers/business.js`

- En `validateNewBusiness`, exigir categoría, calle, número exterior, colonia,
  ciudad, código postal y coordenadas finitas.
- Mantener `validateBusinessPayload` y los defaults de `buildBusinessCreateData`.

## 5. Pruebas

- `business-self-service.test.js`: rechazo sin categoría, sin domicilio y sin pin;
  el alta válida sigue creando inactivo, asignando admin y notificando.
- `super-businesses.test.js`: reemplazar el caso de alta mínima por rechazos 400;
  el alta válida sigue publicada y sin membresía.

## 6. Documentación

- `docs/rules/design-rules.md`: describir el alta en dos pasos y sus campos.
- `docs/file-inventory.md`: actualizar el formulario compartido y sus wrappers.
- Nota de actualización en `docs/plans/done/negocios-formulario-unificado.md`.

## 7. Criterios de aceptación

- Ambos formularios muestran solo dos pasos y los campos indicados.
- No se puede crear un negocio sin categoría, domicilio completo o pin, ni desde
  la UI ni desde el API.
- El super admin crea publicado; el usuario crea inactivo como admin.
- `npm run lint` y las pruebas de integración pasan.
