# Twilio Verify — estado de entrega de SMS (Event Streams)

> **Estado:** Implementado — commit `3795a17`

## Contexto

Al verificar teléfonos con Twilio Verify, el envío puede aceptarse (`status=pending`) y luego fallar en la red del operador (p. ej. error 30005 "Unknown destination handset" en AT&T México). Hoy `helpers/notifications.js` solo registra la respuesta inmediata de la API de Verify, así que nunca queda traza del fallo asíncrono, ni un SID que Twilio soporte pueda rastrear.

## Hallazgos de la investigación (Twilio, 2026)

- El recurso **Verifications no acepta `StatusCallback`** y el recurso **Verify Webhooks** solo cubre Push (`factor.*` / `challenge.*`), no SMS.
- El estado de entrega de SMS de Verify se obtiene únicamente vía **Event Streams**, con los eventos `com.twilio.accountsecurity.verify.message.{sent,delivered,read,undelivered,failed}`.
- Esos eventos traen `message_status` (`DELIVERED`/`SENT`/`UNDELIVERED`/`FAILED`), `verification_sid` (VE), `attempt_sid` (VL), `to`, `channel`, `mcc`/`mnc`. **No** traen `error_code` ni `message_sid`; para eso habría que rutear Verify por un Messaging Service propio con Delivery Status Callback (se descartó por ahora: cambia el sender y no resuelve por sí solo la entrega).
- Los webhooks JSON de Event Streams se firman con `X-Twilio-Signature` sobre la URL completa (incluye `?bodySHA256=...`) y se validan con `validateRequestWithBody` del SDK de Twilio.

## Decisión

Implementar el receptor de Event Streams: un endpoint que valide la firma, persista cada evento y loguee los fallos, sin cambiar el envío actual.

## Cambios

1. **Migración `backend/db/migrations/twilio-message-events.sql`**: tabla `twilio_message_events` (event_id único, event_type, message_status, channel, verification_sid, attempt_sid, service_sid, account_sid, to_phone, mcc, mnc, number_segments, has_fallback, is_fallback, occurred_at, raw jsonb, created_at) + índices por `to_phone` y `message_status`. Registrar en `db/setup.js`.
2. **`backend/src/boot/worker.js`**: en `express.json` agregar `verify` para guardar el cuerpo crudo en `req.rawBody` (necesario para validar la firma).
3. **`backend/routes/phone.js`**: `POST /api/phone/twilio-events`
   - Valida `X-Twilio-Signature` con `twilio.validateRequestWithBody` usando `TWILIO_AUTH_TOKEN` y `APP_URL + req.originalUrl`.
   - Si no hay `TWILIO_AUTH_TOKEN` → 503. Firma inválida → 403. JSON inválido → 400.
   - Persiste cada evento con `ON CONFLICT (event_id) DO NOTHING` (idempotencia ante reintentos).
   - Loguea `UNDELIVERED`/`FAILED` con `to`, `verification_sid`, `attempt_sid` y carrier (`mcc`/`mnc`).
4. **Tests**: `backend/tests/integration/twilioWebhook.test.js` (sin firma→403, firma inválida→403, firma válida delivered→200 + fila, firma válida undelivered→200 + fila). Agregar `twilio_message_events` a la lista de truncado en `tests/helpers/db.js`.
5. **Docs**: `docs/file-inventory.md` (fila de `phone.js` y migración), `docs/commands.md` (setup de Event Streams), `docs/plans/README.md`.

## Setup manual en Twilio (documentar, no automatizar)

1. Console → Explore Products → Developer Tools → **Event Streams** → crear un **webhook Sink** apuntando a `https://delivery.aytencargo.com/api/phone/twilio-events`.
2. Crear una suscripción (Subscription) que enrute a ese Sink los 5 eventos `com.twilio.accountsecurity.verify.message.*`.
3. Verificar que `APP_URL` en el `.env` de producción sea exactamente el host público (para que la firma valide).

## Criterios de aceptación

- `POST /api/phone/twilio-events` responde 200 y guarda filas con firma válida; 403 sin firma o con firma inválida.
- Los eventos `UNDELIVERED`/`FAILED` quedan logueados con SIDs rastreables.
- `npm run lint` (backend/frontend) y `./scripts/run-all-tests.sh unit` en verde.
- Sin cambios de comportamiento en `send-code`/`verify-code` ni nuevas variables de entorno.

## Riesgos / notas

- Se descartó (por ahora) el enfoque de `error_code` + `message_sid` vía Messaging Service propio. Si se necesita el `30005` textual, ese sería el siguiente paso.
- Si `APP_URL` tiene un path o puerto distinto al público real, la firma fallará (403).
