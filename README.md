# ecomdelivery — Plataforma de delivery multi-negocio

Aytencargo: clientes, administradores de negocio, repartidores y super admin.
Un solo sitio en `aytencargo.com`: home y landing fusionados con la app de
delivery. `delivery.aytencargo.com` redirige al dominio principal.

## Quick start (desarrollo)

```bash
cp .env.example .env    # edita tus valores
cd backend && npm install
cd ../frontend && npm install
```

Backend (puerto 5000) y frontend (Vite, puerto 5173):

```bash
cd backend && npm run dev      # NODE_ENV=development node --watch index.js
cd frontend && npm run dev     # vite
```

El backend aplica las migraciones al arrancar.

## Super admin

Define los datos en `.env` (`SUPER_ADMIN_FIRST_NAME`, `SUPER_ADMIN_LAST_NAME`, `SUPER_ADMIN_PHONE`, `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`) y la clave compartida del panel (`SUPER_ADMIN_SECURITY_KEY`, genera una con `openssl rand -hex 32`). Crea la cuenta manualmente (el script la marca ya verificada, sin OTP ni correo; si el usuario ya existe solo avisa):

```bash
cd backend && npm run create:superadmin

# Producción (dentro del contenedor)
docker compose exec backend node scripts/create-super-admin.js
```

No se ejecuta en cada deploy. En producción, si editaste el `.env` con el stack corriendo, recrea el backend antes del `exec` (`docker compose up -d backend`; un `restart` no recarga las variables). Para promover/revocar a un usuario ya registrado:

```bash
cd backend
npm run make:superadmin -- 3312345678               # teléfono, email o uid
npm run make:superadmin -- user@mail.com --revoke   # quitar el flag
npm run make:superadmin -- user@mail.com --reset-second-factor  # recuperar acceso si se perdió el factor
```

Luego entra a `/super` (Órdenes, Usuarios, Negocios, Unidades, Catálogo, Ajustes): se pedirá la
`SUPER_ADMIN_SECURITY_KEY` una vez y se recordará en el dispositivo hasta cerrar sesión. Configura
su segundo factor en `/super/seguridad`. Cualquier usuario puede activar TOTP o código por email desde `/cuenta/seguridad`; ambos empiezan apagados y el login solo pide código si el usuario los activa. En escritorio, `/super` usa sidebar y dashboard; en móvil conserva las tabs. Las oficinas de devolución se administran en `/super/oficinas`.

En `/super/ajustes` se definen dos comisiones globales: **Aytencargo** (default 15%, configurable
con la env var `DEFAULT_COMMISSION_RATE`) y **venta directa** (default 5%). Los productos se muestran
siempre a **precio base** y se agrega una sola línea **«Servicio»** =
`ceil(subtotal × comisión/100)` al final de la cuenta; el cliente paga `base + servicio + envío`.

Un negocio puede habilitar la **venta directa** desde `/admin/:id/envios`. Cuando lo hace, el
cliente elige en el checkout entre **entrega Aytencargo** (comisión y envío globales, repartidor de
la plataforma) o **entrega directa de la tienda** (comisión de venta directa, envío fijado por el
negocio en monto fijo o por bloques y logística gestionada por la tienda). Los pedidos de tienda no
entran al pool de repartidores y los cierra el admin del negocio.

El **envío de Aytencargo** depende solo de la distancia en línea recta (Haversine): `ceil(distancia_m / delivery_block_meters) × delivery_block_price`. El tamaño del bloque (metros) y su precio (pesos) son **configurables** por el super admin en `/super/ajustes` (default 100 m y $4); no dependen de la cantidad ni del tipo de producto. En
`/super/ajustes` se ajusta el **máximo de artículos por pedido** (default 10), editable vía
`PUT /api/_super/settings` (`order_max_items`) y expuesto al cliente en `GET /api/config`.

La **promo de primera compra** (toggle en `/super/ajustes`) da envío y comisión gratis en
el primer pedido entregado de quienes se registren mientras esté activa; el repartidor
cobra normal (Aytencargo subsidia). Se consume al entregar y cerrarla la revoca para todos.

Los **cupones de envío gratis** se crean en `/super/cupones` (código manual, negocio
opcional, expiración y activo). El cliente los canjea en `/cupones`; el crédito queda en su
cuenta y se aplica a un pedido eligiéndolo en el checkout (uno por pedido). Si el pedido se
cancela o no se surte, el crédito se devuelve.

Los pedidos guardan `reputation_amount` y la comisión como **snapshot**, por lo que el historial no
cambia. Los descuentos (promo/cupón) se guardan como `discount_amount`/`discount_kind` y el
`total` los refleja; el pago del repartidor usa los valores de lista. La reputación (límite y
puntos) se calcula sobre el **subtotal de productos base**, sin servicio ni envío.

## Tests

```bash
cd backend && npm test     # Jest + Supertest (unit + integración con Postgres)
cd backend && npm run lint
cd frontend && npm run lint && npm run build
```

Los tests de integración crean una base aparte (`<DB_NAME>_test`) y la reinician en
cada prueba; no tocan la base de desarrollo.

## Docker (producción)

```bash
cp .env.example .env    # define DB_PASSWORD, JWT_SECRET, dominios y credenciales
docker compose up -d --build
docker compose logs -f backend
```

Servicios:

| Servicio | Contenido | Notas |
|---|---|---|
| `db` | PostgreSQL 16 | volumen `pgdata`, healthcheck |
| `backend` | API Express (cluster) | escribe uploads en el volumen `uploads` |
| `frontend` | build de Vite + nginx | único puerto publicado (`HTTP_PORT`, default 80) y conecta a `proxy-net` (red externa del proxy inverso compartido, `infra-proxy`) |

Nginx sirve el mismo build en `aytencargo.com` + `www.aytencargo.com`.
`delivery.aytencargo.com` responde **301** a `https://aytencargo.com` conservando
la ruta y el query string (`deploy/nginx/ecomdelivery.conf`). También hay un
`server` por defecto para healthchecks por IP.

Cada server block principal (`aytencargo.com` y el fallback por IP):

- `/api/` → proxy al backend (con `proxy_buffering off` y timeouts largos para **SSE**).
- `/images/` → volumen `uploads` (logos y fotos de productos).
- `/` → SPA con fallback a `index.html`.
- `/healthz` → 200 para healthchecks.

Las imágenes subidas viven en el volumen `uploads`, compartido entre `backend`
(escritura) y `frontend` (lectura). Sin TLS en el contenedor: la terminación TLS
se hace en el proxy inverso de la infraestructura.

Cuando se usa el reverse proxy compartido (`infra-proxy`, Caddy en la red externa
`proxy-net`), el frontend se alcanza como `ecd-frontend:80` y **no debe publicar**
el puerto 80 del host (Caddy lo ocupa): define `HTTP_PORT` a un puerto libre
(ej. `8080`). Caddy conserva el `Host` original; nginx redirige
`delivery.aytencargo.com` al dominio principal.

Después del primer arranque, crea el super admin dentro del contenedor:

```bash
docker compose exec backend node scripts/make-super-admin.js 3312345678
```

## CI

`.github/workflows/ci.yml` corre en cada push/PR:

1. **Backend**: Postgres 16 de servicio → `npm ci`, `npm run lint`, `npm test`.
2. **Frontend**: `npm ci`, `npm run lint`, `npm run build`.
3. **Docker**: valida `docker compose config` y construye ambas imágenes.

## Documentación

| Quiero... | Leer... |
|---|---|
| Guía de trabajo para agentes | [`AGENTS.md`](AGENTS.md) |
| Arrancar el proyecto por primera vez | [`docs/guides/quick-start.md`](docs/guides/quick-start.md) |
| Comandos (dev, tests, Docker, super admin) | [`docs/commands.md`](docs/commands.md) |
| Inventario funcional de archivos | [`docs/file-inventory.md`](docs/file-inventory.md) |
| Reglas de backend | [`docs/rules/backend-rules.md`](docs/rules/backend-rules.md) |
| Reglas de diseño UI | [`docs/rules/design-rules.md`](docs/rules/design-rules.md) |
| Historial de planes | [`docs/plans/README.md`](docs/plans/README.md) |

## Stack

- Node.js + Express (ES modules, cluster mode)
- PostgreSQL 16 (una sola base, todo en `public`)
- JWT (teléfono + contraseña), OTP por SMS (Twilio Verify)
- TOTP (`otplib` + `qrcode`) y código por email opcionales como segundo factor del login de cualquier cuenta, y clave `SUPER_ADMIN_SECURITY_KEY` para el panel y sus mutaciones
- SSE para eventos de órdenes en vivo (bus local por worker + relé IPC entre workers del cluster)
- Nodemailer (email) + Twilio WhatsApp + Telegram (alertas al operador)
- Google Maps (geocoding, mapas)
- IA de catálogo con Google Gemini (opcional: `GEMINI_API_KEY`)
- React 19 + Vite 6 + Tailwind 4 + React Query

## Fases

El plan con el checklist por fases vive en
`../docs/plans/pending/ecomdelivery.md` (repo `gs-ecom`).
