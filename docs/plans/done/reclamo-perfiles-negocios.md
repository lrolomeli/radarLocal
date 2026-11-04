# Plan: Consentimiento y reclamo de perfiles de negocios

> **Estado:** Implementado — commit `e4016b1`.
>
> **Actualización 2026-11-04:** los usuarios con sesión reclaman con una confirmación de un botón (sin formulario) usando los datos de su cuenta; el super admin ve el chip “Cuenta registrada”. Los invitados conservan el formulario.

## 1. Contexto

La plataforma puede crear perfiles de negocios desde el panel del super admin y publicarlos
sin que el negocio haya autorizado el uso de sus datos. También existe el alta de
autoservicio (`POST /api/businesses`), pero no captura ni persiste la aceptación de términos
para negocios.

Se necesita:

1. Que un negocio pueda **autorizar** el uso de sus datos sin obligarlo a crear una cuenta.
2. Que el super admin **apruebe manualmente** cada autorización.
3. Que el alta de autoservicio capture la aceptación de los **Términos para Negocios**.
4. Que exista evidencia legal versionada de cada aceptación.
5. Un solo **QR** que apunte al formulario de alta existente
   (`/cuenta/negocios/nuevo`). Sin QR por negocio.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Reclamo | Formulario público; se puede enviar con o sin cuenta. |
| D2 | Aprobación | Siempre manual por el super admin. |
| D3 | Vínculo a cuenta | Opcional. El consentimiento es válido sin cuenta. |
| D4 | Alta de negocio | Se reutiliza `/cuenta/negocios/nuevo`; no hay formulario nuevo. |
| D5 | QR | Uno solo, al formulario de alta. Para cada negocio se comparte el link. |
| D6 | Baja/oposición | No se implementa por ahora; se atiende manualmente. |
| D7 | Documentos legales | Tres separados por rol: cliente, repartidor y negocio. |
| D8 | Evidencia | `legal_acceptances` con documento, versión, contexto, IP y user-agent. |
| D9 | Copy legal | "Comercio aliado" / "proveedor", no "socio". |
| D10 | Versión legal | La versión vigente la define el backend. |

## 3. Modelo de datos

### `businesses`

- `consent_status`: `unverified` | `pending` | `approved`.
- `consent_source`: `self_registration` | `claim` | `offline`.
- `consent_approved_at`, `consent_approved_by`.

El alta de autoservicio marca `approved` al aceptar términos. Un negocio creado por el super
admin queda `unverified` hasta que se apruebe un reclamo.

### `business_claims`

Solicitud de autorización/reclamo:

- `business_id`, `user_id` (nullable), `claimant_name`, `phone`, `email`,
  `relationship`, `message`.
- `status`: `pending` | `approved` | `rejected`.
- `rejection_reason`, `acceptance_id`, `reviewed_by`, `reviewed_at`.
- Índice único parcial: un reclamo pendiente por negocio.

### `legal_acceptances`

Evidencia de aceptación:

- `user_id` (nullable), `document`, `version`, `context`, `subject_type`, `subject_id`,
  `ip`, `user_agent`, `accepted_at`.

## 4. Flujos

### 4.1 Alta de autoservicio

1. El dueño crea su cuenta y entra a `/cuenta/negocios/nuevo`.
2. El formulario exige aceptar los Términos para Negocios.
3. El backend guarda `legal_acceptances` y marca el negocio como `approved`.
4. El negocio sigue inactivo hasta que el super admin lo publique.

### 4.2 Reclamo de perfil

1. En la página pública del negocio aparece "Perfil no verificado" y la tarjeta de reclamo.
2. Con sesión: formulario prellenado. Sin sesión: nombre, WhatsApp, correo opcional,
   relación, mensaje y aceptación de términos.
3. Se crea `business_claims` en `pending` y el negocio pasa a `pending`.
4. El super admin aprueba o rechaza manualmente.
5. Al aprobar: `consent_status = approved`, `consent_source = claim`.
6. Si el reclamo tiene `user_id`, se puede agregar a `business_members`; si no, la
   vinculación queda pendiente y es opcional.

### 4.3 QR

- Tarjeta en el panel super con QR descargable hacia `/cuenta/negocios/nuevo`.
- El link conserva `?src=qr` a través del login/registro.
- Para cada negocio se comparte `/{slug}` o `/{slug}?reclamar=1`.

## 5. Archivos

### Backend

- `db/migrations/business-consent.sql`
- `db/setup.js`
- `src/legal/versions.js`
- `src/repositories/legalAcceptanceRepository.js`
- `src/repositories/businessClaimRepository.js`
- `src/services/businessClaimService.js`
- `routes/businesses.js` (claim y consentimiento)
- `routes/super/businessClaims.js`
- `routes/super/index.js`
- `routes/auth.js` + `src/services/authService.js`
- `routes/profile.js`
- `helpers/business.js`
- `src/services/storefrontService.js`
- `src/services/superAlerts.js`

### Frontend

- `content/legal/terms.js` (cliente)
- `content/legal/driverTerms.js`
- `content/legal/businessTerms.js`
- `content/legal/privacy.js`
- `pages/LegalPage.jsx`
- `pages/RegisterPage.jsx`
- `pages/AccountPage.jsx`
- `shared/BusinessCreateForm.jsx`
- `pages/account/NewBusinessPage.jsx`
- `pages/BusinessPage.jsx`
- `components/storefront/ClaimBusinessModal.jsx`
- `components/super/QrShareCard.jsx`
- `pages/super/BusinessesPage.jsx` (reclamos + QR)
- `services/businessService.js`
- `services/driverService.js`
- `App.jsx`

## 6. Fases

1. Migración, versiones legales y evidencia.
2. Términos de negocio en el alta existente + QR.
3. Reclamo público + aprobación manual + badge.
4. Notificaciones, pruebas y documentación.

## 7. Criterios de aceptación

- [x] Un negocio puede estar `approved` sin usuario vinculado.
- [x] El alta de autoservicio exige términos de negocio y guarda evidencia.
- [x] Un negocio creado por el super admin queda `unverified`.
- [x] Se puede reclamar con o sin cuenta.
- [x] El super admin aprueba o rechaza manualmente.
- [x] Al aprobar, el perfil deja de mostrar "no verificado".
- [x] El QR apunta a `/cuenta/negocios/nuevo` y se descarga en PNG.
- [x] Registro, repartidor, alta y reclamo guardan evidencia versionada.
- [x] `npm run lint` y las pruebas pasan.

## 8. Commits

- `e4016b1` — feat: consentimiento y reclamo de perfiles de negocios.
