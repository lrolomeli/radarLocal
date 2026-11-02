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
| D1 | Alcance de los T&C | Tres documentos separados: clientes, repartidores y negocios |
| D2 | Aviso de privacidad | Documento separado (LFPDPPP) |
| D3 | Captura de la aceptación | Mensaje + links y checkbox en el flujo de cada rol |
| D4 | Evidencia en BD | `legal_acceptances` con documento, versión, contexto, IP y user-agent |
| D5 | Ubicación de los links | En el registro y en el home + landing unificado |
| D6 | Apertura de los documentos | Nueva pestaña (`target="_blank"`) para no perder el wizard |
| D7 | Pagos | Hoy solo efectivo y transferencia; pago en línea futuro |
| D8 | Titular legal | AYTENCARGO (persona moral, Guadalajara, Jalisco) — aún sin constituir; placeholders marcados |

> **Advertencia:** el contenido es un borrador y **requiere revisión de un abogado**. Los
> placeholders (razón social, RFC, domicilio, correos) deben completarse antes de publicar.

## 3. Cambios

- **Contenido**
  - `frontend/src/content/legal/terms.js`: Términos para clientes, con `version` y
    `lastUpdated`.
  - `frontend/src/content/legal/driverTerms.js`: Términos para repartidores.
  - `frontend/src/content/legal/businessTerms.js`: Términos para negocios.
  - `frontend/src/content/legal/privacy.js`: Aviso de Privacidad (LFPDPPP).
- **Frontend**
  - `frontend/src/pages/LegalPage.jsx`: render genérico de los 4 documentos.
  - `App.jsx`: rutas públicas `/terminos`, `/terminos-repartidor`, `/terminos-negocio` y
    `/aviso-de-privacidad`.
  - `RegisterPage.jsx`: aviso con links en el paso final y `terms_accepted` + `terms_version`.
  - `AccountPage.jsx`: aceptación de términos de repartidor antes de la solicitud.
  - `shared/BusinessCreateForm.jsx`: aceptación de términos de negocio en el alta.
- **Backend**
  - `src/legal/versions.js`: versión vigente por documento.
  - `src/services/legalService.js` y `src/repositories/legalAcceptanceRepository.js`.
  - `routes/auth.js` y `src/services/authService.js`: validación y evidencia en el registro.
  - `routes/profile.js`: evidencia de términos de repartidor.
  - `helpers/business.js` + `routes/businesses.js`: evidencia de términos de negocio.
- **Tests**
  - `tests/helpers/api.js`: `terms_accepted` + `terms_version` en `registerUser`.
  - `tests/integration/auth.test.js`: campo en los POST inline + test de rechazo sin el campo.
  - `tests/integration/business-claims.test.js`: evidencia de los tres roles.

## 4. Criterios de aceptación

- [ ] Al registrarse se muestra el aviso con links a `/terminos` y `/aviso-de-privacidad`.
- [ ] Existen 3 documentos separados y se muestran en el flujo de cada rol.
- [ ] Los 4 documentos son accesibles sin sesión y se renderizan con tokens `ate-*`.
- [ ] `POST /auth/register` sin `terms_accepted: true` responde `400`.
- [ ] El registro normal (con `terms_accepted` y `terms_version`) sigue funcionando.
- [ ] Cada aceptación queda en `legal_acceptances` con versión, contexto e IP.
- [ ] `npm run lint` y tests del backend y lint + build del frontend pasan.

## 5. Verificación

- `cd backend && npm run lint && npm test`.
- `cd frontend && npm run lint && npm run build`.
