# Comandos Útiles

Referencia unificada de los comandos del proyecto: desarrollo, tests, Docker, super admin y CI.

---

## Instalación

```bash
cp .env.example .env          # edita tus valores
cd backend && npm install
cd ../frontend && npm install
```

## Desarrollo

Backend en `:5000` y frontend (Vite) en `:5173`:

```bash
cd backend && npm run dev      # NODE_ENV=development node --watch index.js
cd frontend && npm run dev     # vite
```

El backend aplica las migraciones al arrancar (proceso primario del cluster).

### Super admin (primer arranque)

Define los datos en `.env` (`SUPER_ADMIN_FIRST_NAME`, `SUPER_ADMIN_LAST_NAME`, `SUPER_ADMIN_PHONE`, `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`) y crea la cuenta. El script los lee del `.env`, la marca ya verificada (sin OTP ni correo) y si el usuario ya existe solo avisa:

```bash
cd backend && npm run create:superadmin

# Producción (dentro del contenedor)
docker compose exec backend node scripts/create-super-admin.js
```

No se ejecuta en el deploy: córrelo manualmente una vez. En producción las `SUPER_ADMIN_*` se inyectan al contenedor vía `docker-compose.yml`; si editaste el `.env` con el stack corriendo, recrea el backend antes del `exec` (un `restart` no recarga las variables):

```bash
docker compose up -d backend    # recrea y toma las nuevas SUPER_ADMIN_*
docker compose exec backend node scripts/create-super-admin.js
```

Para promover/revocar a un usuario ya registrado:

```bash
cd backend
npm run make:superadmin -- 3312345678               # teléfono, email o uid
npm run make:superadmin -- user@mail.com --revoke   # quitar el flag
npm run make:superadmin -- user@mail.com --reset-second-factor  # recuperar acceso si se perdió el factor
```

Define también `SUPER_ADMIN_SECURITY_KEY` (genera una con `openssl rand -hex 32`). Después entra a `/super`: la clave se pide una vez y se recuerda en el dispositivo hasta cerrar sesión. Cualquier usuario, incluido el super admin, puede activar TOTP o código por email desde `/cuenta/seguridad` (sin contraseña, solo sesión); ambos empiezan apagados. El super admin puede restablecer ambos factores desde `/super/usuarios`. El panel `/super` usa sidebar y dashboard en escritorio; en móvil mantiene las tabs. Las oficinas de devolución se administran en `/super/oficinas`.

## Tests y linter

Batería unificada (backend lint + Jest, frontend tests + lint + build, health checks):

```bash
./scripts/run-all-tests.sh unit              # Batería completa (auto-lift del backend)
./scripts/run-all-tests.sh unit --quiet      # Solo resumen pass/fail (propaga fallos)
./scripts/run-all-tests.sh unit --skip-health    # Sin health checks
./scripts/run-all-tests.sh docker            # Valida docker-compose.yml
```

O directamente:

```bash
cd backend && npm test                # Jest + Supertest (unit + integración con Postgres)
cd backend && npm run test:coverage   # Igual + reporte y umbral de cobertura
cd backend && npm run lint            # ESLint (informativo)
cd backend && npm run lint:ci         # ESLint con 0 warnings (bloqueante)
cd frontend && npm test               # Vitest + React Testing Library
cd frontend && npm run lint:ci        # ESLint con 0 warnings (bloqueante)
cd frontend && npm run build          # Vite
```

Los tests de integración crean una base aparte (`<DB_NAME>_test`) y la reinician en cada prueba; no tocan la base de desarrollo.

### Auditoría de dependencias

```bash
cd backend && npm audit --omit=dev --audit-level=high  # Producción debe quedar en 0
cd frontend && npm audit --audit-level=high
```

El backend conserva 5 vulnerabilidades **low de desarrollo** en `jest`/`deepmerge`; el único fix que ofrece npm es bajar a Jest 25, por lo que se acepta como riesgo de tooling hasta que Jest publique el parche. CI bloquea vulnerabilidades high/critical en dependencias de producción.


## Scripts de operación

Todos viven en `scripts/` y tienen atajo npm en el `package.json` raíz.

```bash
npm run dev            # Levanta backend (5000) + frontend (5173) en background
npm run dev:status     # Estado de los servidores
npm run dev:logs       # Logs en tiempo real
npm run dev:stop       # Detiene ambos
npm test               # = ./scripts/run-all-tests.sh unit
npm run test:backend   # Solo Jest backend
npm run test:frontend  # Solo Vitest frontend
npm run test:coverage  # Cobertura backend con umbral
npm run monitor        # Health checks (synthetic-check.js)
npm run backup         # Backup de DB + .env + imágenes (conserva 10)
npm run restore        # Restaura un backup (DROP + recreate, --dry-run disponible)
npm run deploy         # Backup + git pull --ff-only + rebuild --wait + smoke check
```

Detalles:

| Script | Qué hace |
|---|---|
| `scripts/dev.sh` | Servidores de desarrollo con PID/logs en `tmp/`: `start/start:network/stop/status/restart/logs`. |
| `scripts/run-all-tests.sh` | Modos `unit` y `docker`; flags `--quiet/--verbose/--skip-lint/--skip-frontend/--skip-health`. |
| `scripts/backup.sh` | `pg_dump` vía Docker + `.env` + imágenes; envía a `BACKUP_RECEIVER_URL` si está definido. |
| `scripts/restore.sh` | Lista backups y restaura; `./scripts/restore.sh 2 --dry-run` previsualiza. |
| `scripts/deploy.sh` | Backup previo (`RUN_BACKUP=0` lo omite), `git pull --ff-only`, rebuild con `--wait` y smoke check dentro del contenedor `backend` (`/opt/smoke/synthetic-check.js`). `DEPLOY_HEALTH_URL` sobreescribe el destino (default `http://frontend`). |
| `scripts/synthetic-check.js` | Health checks (`BASE_URL`, `VERBOSE`), ideal para cron. En deploy se monta read-only en `backend:/opt/smoke`. |
| `scripts/server.js` | Receptor de backups (`PORT`/`DEST` por env); pensado como servicio systemd. |

## Docker (producción)

```bash
cp .env.example .env          # define DB_PASSWORD, JWT_SECRET, dominios y credenciales
docker compose up -d --build
docker compose logs -f backend
docker compose logs -f frontend
docker compose up -d --build backend    # rebuild solo backend
docker compose up -d --build frontend   # rebuild solo frontend
docker compose down
```

Servicios: `db` (PostgreSQL 16), `backend` (API Express cluster) y `frontend` (build de Vite + nginx, único puerto publicado vía `HTTP_PORT`, default 80). El volumen `uploads` se comparte entre backend (escritura) y frontend (lectura). El frontend también conecta a `proxy-net` (red externa de `infra-proxy`); si se usa ese reverse proxy, Caddy lo alcanza como `ecd-frontend:80`, define `HTTP_PORT` a un puerto no conflictivo (Caddy ocupa 80/443) y `HTTP_BIND=127.0.0.1` para no exponer nginx directamente. Nginx reescribe `X-Forwarded-For` con la IP real (`real_ip` en `deploy/nginx/ecomdelivery.conf`) y reenvía `X-Forwarded-Proto`, así el backend ve `req.ip` y `req.protocol` correctos.

Después del primer arranque, crea el super admin dentro del contenedor:

```bash
docker compose exec backend node scripts/make-super-admin.js 3312345678
```

> **Nginx:** sirve la app en `radar.aytencargo.com`. `aytencargo.com`, `www.aytencargo.com` y `delivery.aytencargo.com` responden 302 (301 tras verificar) a `https://radar.aytencargo.com` conservando ruta y query (`deploy/nginx/ecomdelivery.conf`).

## Base de datos

```bash
# Consola psql dentro del contenedor
docker compose exec db psql -U postgres -d ecomdelivery

# Ver migraciones aplicadas
docker compose exec db psql -U postgres -d ecomdelivery -c "SELECT name, executed_at FROM schema_migrations ORDER BY executed_at"
```

Las migraciones corren automáticamente al arrancar el backend. Para agregar una: crear el `.sql` y registrarlo en el array `MIGRATIONS` de `backend/db/setup.js`.

## Variables de entorno

- `backend/.env` **no** entra al contenedor automáticamente: cada variable nueva que lea el backend debe mapearse EXPLÍCITAMENTE en `docker-compose.yml` (servicio `backend` → `environment:`).
- `SUPER_ADMIN_SECURITY_KEY` es obligatoria al arrancar y se usa para entrar al panel `/super` y autorizar sus mutaciones (`X-Super-Key`). Genera una con `openssl rand -hex 32`.
- Sin SMTP ni Twilio configurados los envíos se **omiten** y se registran en la tabla `notifications` con `status='skipped'`.
- `WHATSAPP_DISABLED=true` desactiva WhatsApp aunque Twilio esté configurado.
- Telegram: `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` (varios por coma) envían alertas al grupo del operador; `TELEGRAM_DISABLED=true` las apaga y `ORDER_PENDING_ALERT_MINUTES` (default 10, `0` desactiva) define cuándo avisar de un pedido sin aceptar.
- Sin `GEMINI_API_KEY` los endpoints `/admin/businesses/:id/ai/*` responden 503.
- Lista completa y comentada: `.env.example`.

## Twilio Verify (estado de entrega)

Con `PHONE_VERIFICATION_ENABLED=true` y las credenciales `TWILIO_*`, los SMS de Verify se envían normalmente, pero el fallo asíncrono del carrier (p. ej. `30005` en AT&T México) no se registra. Para eso el backend expone `POST /api/phone/twilio-events`: valida la firma de Twilio y guarda cada evento en la tabla `twilio_message_events`.

Configuración (una sola vez en la consola de Twilio):

1. Explore Products → Developer Tools → **Event Streams** → *Create new sink* (tipo **Webhook**) apuntando a `https://<dominio>/api/phone/twilio-events`.
2. Crea una *Subscription* a ese Sink con los eventos `com.twilio.accountsecurity.verify.message.sent`, `.delivered`, `.read`, `.undelivered` y `.failed`.
3. `APP_URL` debe ser el host público exacto: la firma se calcula sobre esa URL (si no coincide, el webhook responde 403).

```bash
# Últimos eventos recibidos
docker compose exec db psql -U postgres -d ecomdelivery -c \
  "SELECT occurred_at, to_phone, message_status, verification_sid, attempt_sid, mcc, mnc FROM twilio_message_events ORDER BY id DESC LIMIT 20"
```

## CI (GitHub Actions)

`.github/workflows/ci.yml` corre en cada push/PR:

| Job | Qué hace |
|---|---|
| `backend` | Postgres 16 de servicio → `npm ci`, `npm run lint`, `npm test`. |
| `frontend` | `npm ci`, `npm run lint`, `npm run build`. |
| `docker` | Valida `docker compose config` y construye ambas imágenes. |
