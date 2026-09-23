# Plan: Términos y Condiciones y Aviso de Privacidad

> **Estado:** En implementación.

## 1. Contexto

El registro (`frontend/src/pages/RegisterPage.jsx`) no muestra ningún aviso legal ni enlaza a
Términos y Condiciones. El backend tiene un guard en `backend/src/services/authService.js:32`
(`"Debes aceptar los Términos de Servicio"`) pero está desactivado: `termsAccepted()` devuelve
`true` cuando el campo `terms_accepted` no viene en el payload (`authService.js:221-226`) y el
frontend nunca lo envía. No existen documentos, páginas ni rutas legales en el repo.

Se quiere que al registrarse aparezca el mensaje **"Al crear tu cuenta aceptas los Términos y
Condiciones y el Aviso de Privacidad"**, con links para abrir ambos documentos, y que el backend
valide la aceptación.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Alcance de los T&C | Un documento para los tres roles: clientes, negocios y repartidores |
| D2 | Aviso de privacidad | Documento separado (LFPDPPP) |
| D3 | Captura de la aceptación | Solo mensaje + links (sin checkbox), se envía `terms_accepted: true` |
| D4 | Evidencia en BD | No se persiste; solo se valida en el registro |
| D5 | Ubicación de los links | Solo app de delivery (registro); la landing de marca no cambia |
| D6 | Apertura de los documentos | Nueva pestaña (`target="_blank"`) para no perder el wizard |
| D7 | Pagos | Hoy solo efectivo y transferencia; pago en línea futuro |
| D8 | Titular legal | AYTENCARGO (persona moral, Guadalajara, Jalisco) — aún sin constituir; placeholders marcados |

> **Advertencia:** el contenido es un borrador y **requiere revisión de un abogado**. Los
> placeholders (razón social, RFC, domicilio, correos) deben completarse antes de publicar.

## 3. Cambios

- **Contenido**
  - `frontend/src/content/legal/terms.js`: Términos y Condiciones (3 roles), con `version` y
    `lastUpdated`.
  - `frontend/src/content/legal/privacy.js`: Aviso de Privacidad (LFPDPPP).
- **Frontend**
  - `frontend/src/pages/LegalPage.jsx` (nuevo): página pública, fuera de `ClientLayout`, con
    tokens `ate-*`, render genérico de secciones y "Última actualización".
  - `App.jsx`: rutas públicas `/terminos` y `/aviso-de-privacidad`.
  - `RegisterPage.jsx`: aviso con links en el paso final y `terms_accepted: true` en el POST.
- **Backend**
  - `routes/auth.js`: `terms_accepted: { required: true, type: "boolean" }` en `registerRules`.
  - `src/services/authService.js`: `termsAccepted()` estricto (`=== true`).
- **Tests**
  - `tests/helpers/api.js`: `terms_accepted: true` en `registerUser`.
  - `tests/integration/auth.test.js`: campo en los POST inline + test de rechazo sin el campo.

## 4. Criterios de aceptación

- [ ] Al registrarse se muestra el aviso con links a `/terminos` y `/aviso-de-privacidad`.
- [ ] Ambos documentos son accesibles sin sesión y se renderizan con tokens `ate-*`.
- [ ] `POST /auth/register` sin `terms_accepted: true` responde `400`.
- [ ] El registro normal (con `terms_accepted: true`) sigue funcionando.
- [ ] `npm run lint` y tests del backend y lint + build del frontend pasan.

## 5. Verificación

- `cd backend && npm run lint && npm test`.
- `cd frontend && npm run lint && npm run build`.
