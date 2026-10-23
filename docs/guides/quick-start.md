# Guía de Inicio Rápido

Guía paso a paso para levantar `ecomdelivery` por primera vez en desarrollo local.

## Requisitos

| Herramienta | Versión |
|---|---|
| Node.js | 20+ |
| PostgreSQL | 16+ (en CI se usa `postgres:16-alpine`) |

## 1. Crear la base de datos

```bash
psql -U postgres -c "CREATE DATABASE ecomdelivery;"
```

El esquema, las migraciones y el catálogo global se crean/siembran automáticamente al arrancar el backend por primera vez (proceso primario del cluster).

## 2. Configurar variables de entorno

```bash
cp .env.example .env
```

Edita al menos `DB_PASSWORD` y `JWT_SECRET` (el backend aborta si faltan o contienen `CHANGE_ME`). Lista completa y comentada en `.env.example`; resumen por grupos:

| Grupo | Variables |
|---|---|
| Database | `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` |
| Auth | `JWT_SECRET` |
| Server | `NODE_ENV`, `PORT`, `CLUSTER_WORKERS`, `DB_POOL_PER_WORKER` |
| SMS / teléfono | `PHONE_VERIFICATION_ENABLED`, `TWILIO_*` |
| WhatsApp | `TWILIO_*`, `WHATSAPP_DISABLED` |
| Repartidores | `DRIVER_WHATSAPP_LINK`, `DRIVER_WHATSAPP_PHONE` |
| Email | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `MAIL_REPLY_TO` (proveedor recomendado: Brevo `smtp-relay.brevo.com:587`; `MAIL_FROM` es el remitente visible, no el login SMTP) |
| Mapas / IA | `GOOGLE_MAPS_API_KEY`, `VITE_GOOGLE_MAPS_API_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL` |
| Frontend / marca | `VITE_API_BASE_URL`, `VITE_APP_NAME`, `VITE_BRAND_NAME` |
| Soporte | `VITE_SUPPORT_WHATSAPP` (WhatsApp del menú lateral y del aviso de productos en el catálogo; vacío = enlaces ocultos) |
| Assets | `UPLOADS_DIR`, `ASSETS_DIR` |
| Super admin | `SUPER_ADMIN_FIRST_NAME`, `SUPER_ADMIN_LAST_NAME`, `SUPER_ADMIN_PHONE`, `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD` |
| Misc | `LOAD_TEST_KEY`, `APP_URL` |

> **Mapas:** el home, el mapa y el registro de domicilio usan Google Maps/Places. Habilita **Maps JavaScript API** y **Places API (New)** en el proyecto de Google Cloud asociado a `VITE_GOOGLE_MAPS_API_KEY` y autoriza `aytencargo.com`, `www.aytencargo.com` y `localhost` en las restricciones HTTP referrer. Sin key o con la key restringida, el home muestra el fallback de logos y la captura manual sigue funcionando.

## 3. Instalar dependencias

```bash
cd backend && npm install
cd ../frontend && npm install
```

## 4. Arrancar en desarrollo

Backend en `:5000` y frontend (Vite) en `:5173`:

```bash
cd backend && npm run dev      # NODE_ENV=development node --watch index.js
cd frontend && npm run dev     # vite
```

## 5. Crear el super admin

Define los datos del super admin en `.env`:

```env
SUPER_ADMIN_FIRST_NAME=Ana
SUPER_ADMIN_LAST_NAME=Pérez
SUPER_ADMIN_PHONE=3312345678
SUPER_ADMIN_EMAIL=ana@ejemplo.com
SUPER_ADMIN_PASSWORD=una-contraseña-segura
```

Crea la cuenta (el script los lee del `.env` y la marca ya verificada, sin OTP ni correo):

```bash
cd backend
npm run create:superadmin
```

Si ya existe un usuario con ese teléfono o email, el script solo avisa y no hace nada. Para promover a un usuario **ya registrado** (por teléfono, email o uid):

```bash
cd backend
npm run make:superadmin -- 3312345678
```

Entra a `/super` y configura el **TOTP** en `/super/seguridad` (sin TOTP no se pueden cambiar roles).

## 6. Acceso

| URL | Descripción |
|---|---|
| http://localhost:5173 | App de delivery |
| http://localhost:5000 | API (backend) |
| http://localhost:5000/health | Health check del worker |

En `localhost` se renderiza el mismo home + landing que en `aytencargo.com`.

## 7. Tests y linter

```bash
cd backend && npm test        # Jest + Supertest
cd backend && npm run lint    # ESLint (0 warnings requerido)
cd frontend && npm run lint
cd frontend && npm run build
```

Los tests de integración crean una base aparte (`<DB_NAME>_test`) y la reinician en cada prueba.

## 8. Despliegue (Docker)

Define en `.env` al menos `DB_PASSWORD`, `JWT_SECRET`, los dominios y los datos del super admin (`SUPER_ADMIN_*`):

```bash
cp .env.example .env
docker compose up -d --build
docker compose logs -f backend
```

El super admin **no se crea en el deploy**. Después del primer arranque, ejecútalo manualmente una vez (lee los `SUPER_ADMIN_*` del `.env` y no hace nada si el usuario ya existe):

```bash
docker compose exec backend node scripts/create-super-admin.js
```

> Si editaste el `.env` con el stack ya corriendo, recrea el backend antes (`docker compose up -d backend`); un `restart` no recarga las variables.

Luego inicia sesión y configura el TOTP en `/super/seguridad`. Para promover a un usuario ya registrado:
`docker compose exec backend node scripts/make-super-admin.js <teléfono|email|uid>`.

## Troubleshooting

- **`JWT_SECRET is not set or still has a placeholder value`**: define `JWT_SECRET`/`DB_PASSWORD` en `.env`.
- **`undefined` de `process.env` en el contenedor**: la variable no está mapeada en `docker-compose.yml` (servicio `backend` → `environment:`).
- **Home/landing**: `aytencargo.com` y `delivery.aytencargo.com` comparten el mismo build; el segundo redirige 301 al primero. En localhost siempre entra el home.
- **`Configura VITE_GOOGLE_MAPS_API_KEY` (o cualquier `VITE_*` sin efecto)**: las variables del frontend viven en el `.env` **raíz** (`vite.config.js` usa `envDir: ".."`); reinicia el dev server (`./scripts/dev.sh restart`) después de editarlas. En producción se pasan como build args del `frontend/Dockerfile`.

## Siguientes pasos

| Quiero... | Leer... |
|---|---|
| Entender la arquitectura y reglas de backend | `docs/rules/backend-rules.md` |
| Reglas de UI | `docs/rules/design-rules.md` |
| Todos los comandos disponibles | `docs/commands.md` |
| Inventario de archivos del proyecto | `docs/file-inventory.md` |
| Guía para agentes / vibing | `AGENTS.md` |
