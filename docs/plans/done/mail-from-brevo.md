# Remitente de correo configurable y envío por Brevo

> **Estado:** Implementado — commit `949a3d5`

## Contexto

Los correos de la app salían con `from: "APP_NAME" <SMTP_USER>`, reutilizando la
credencial SMTP como remitente. Con el proveedor actual (`smtp.gmail.com`) esto causa
problemas de entregabilidad: el dominio `aytencargo.com` está autenticado para **Brevo**
(SPF `spf.sendinblue.com`, DKIM `brevo1/brevo2`, DMARC `p=none`), no para Google. Enviar
por Gmail con un `From` de `aytencargo.com` rompe la alineación DMARC y cae en spam.

Brevo además **prohíbe** usar el login SMTP (`xxxxxx@smtp-brevo.com`) como remitente: hay
que especificar un sender verificado o una dirección de dominio autenticado.

## Decisiones

- **Vía de envío:** Brevo SMTP relay directo (`smtp-relay.brevo.com:587`), sin Gmail.
- **Remitente:** `MAIL_FROM` (default `soporte@aytencargo.com`) independiente de
  `SMTP_USER`; `MAIL_REPLY_TO` = `soporte@aytencargo.com`.
- Fallback hacia atrás: si `MAIL_FROM` no está definido, se usa `SMTP_USER`.

## Cambios

- `backend/helpers/notifications.js`: `mailFrom()` y `mailReplyTo()` (exportadas); el
  correo de verificación usa `mailFrom()`.
- `backend/src/services/notificationService.js`: `sendEmail` usa `mailFrom()` y
  `mailReplyTo()`.
- `.env.example`: documentar `MAIL_FROM`/`MAIL_REPLY_TO` y el bloque Brevo.
- `docker-compose.yml`: mapear `MAIL_FROM`/`MAIL_REPLY_TO` en el servicio `backend`.
- Docs: `docs/rules/backend-rules.md` y `docs/guides/quick-start.md`.
- Tests: `backend/tests/unit/email.test.js` verifica el remitente y el fallback.

## Configuración operativa (fuera del repo)

```
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=<Login de Brevo (Settings → SMTP & API → SMTP)>
SMTP_PASS=<SMTP key de Brevo>
MAIL_FROM=soporte@aytencargo.com
MAIL_REPLY_TO=soporte@aytencargo.com
```

Cloudflare Email Routing solo afecta la recepción; no participa en el envío.

## Criterios de aceptación

- El `From` de todos los correos es `MAIL_FROM` (no `SMTP_USER`).
- `Reply-To` es `MAIL_REPLY_TO` cuando está definido.
- Sin `MAIL_FROM`, el comportamiento previo se mantiene (`SMTP_USER`).
- `npm run lint` y Jest pasan.
