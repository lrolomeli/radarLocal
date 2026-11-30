# radar — Red social de negocios locales

> **Enfoque:** red social de negocios locales. Sin red de repartidores ni comisión por pedido:
> cada negocio gestiona sus pedidos (`pickup` o domicilio propio) y las reseñas públicas
> sustituyen la reputación por niveles. Mercado, feed, exploradores y altas por WhatsApp ya
> están en la app.

Aytencargo: clientes, administradores de negocio y super admin. La app vive en
`radar.aytencargo.com`, con el home y la landing fusionados. El apex
`aytencargo.com` y `delivery.aytencargo.com` pertenecen a la app de delivery
(otro repositorio).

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
`SUPER_ADMIN_SECURITY_KEY` una vez y se recordará en el dispositivo hasta cerrar sesión. El super admin
puede activar TOTP o código por email desde `/cuenta/seguridad`; ambos empiezan apagados y el login solo pide código si el usuario los activa. En escritorio, `/super` usa sidebar y dashboard; en móvil conserva las tabs. Las oficinas de devolución se administran en `/super/oficinas`.

Los productos se muestran siempre a **precio base**. **Aytencargo no cobra comisión por pedido**:
el cliente paga `productos + servicio del repartidor`. El repartidor recibe el **100%** de su
servicio y sigue definiendo su tarifa por bloques y su comisión como parte de su precio.

Cualquier cuenta puede **crear su tienda y publicarla al instante** desde `/cuenta/negocios`.
Toda tienda nace con **pickup** (recoger en el local). El negocio puede activar **domicilio con
Aytencargo** desde `/admin/:id/tienda`; si lo activa, el cliente puede elegir entre domicilio o
pickup. El pickup no requiere dirección ni envío y se paga al recoger.

Los pedidos de pickup no entran al pool de repartidores y los cierra el admin del negocio. Los
pedidos con repartidor de Aytencargo conservan el flujo de reparto actual. El canal histórico de
**entrega propia de la tienda** (`store`) queda retirado para pedidos nuevos y se conserva solo
para pedidos antiguos.

El admin del negocio puede desactivar las imágenes de su catálogo público desde
`/admin/:id/tienda` (`catalog_images_enabled`, default activo). Sin imágenes, los productos se
muestran solo con nombre y precio, agrupados por categoría; el negocio sigue visible en home,
directorio y mapa, pero sus productos no aparecen en la portada. El buscador de productos sí los
conserva sin recuadro de imagen.

Los usuarios logueados pueden enviar una **solicitud de pedido libre** a cualquier negocio, tenga o
no productos, desde la card "¿Qué vas a llevar?" de su página. La solicitud aparece en la tab
**Solicitudes** del panel del negocio y de `/super/solicitudes`, se resuelve por WhatsApp desde el
número oficial **33 2892 3965** y no genera pedido, comisión ni reparto.

Si el cliente elige **asignación automática** y no hay repartidores, el pedido se crea con un
**envío estimado** (bloques por defecto 250 m / $5 más 5% de comisión del repartidor) y se
ajusta cuando un repartidor acepta. Mientras espera, el repartidor acumula puntos extra de nivel.

El **envío de Aytencargo** depende solo de la distancia en línea recta (Haversine) y del precio
definido por cada repartidor: `ceil(distancia_total_m / delivery_block_meters) × delivery_block_price`.
Cada repartidor inicia con **250 m por bloque y $5 por bloque** y puede editar ambos valores en
`/repartidor/precio-envio`; no dependen de la cantidad ni del tipo de producto. En
`/super/ajustes` se ajusta el **máximo de artículos por pedido** (default 10), editable vía
`PUT /api/_super/settings` (`order_max_items`) y expuesto al cliente en `GET /api/config`.

La **promo de primera compra** (toggle en `/super/ajustes`) da el servicio de envío gratis en
el primer pedido entregado de quienes se registren mientras esté activa; el repartidor
cobra normal (Aytencargo subsidia). Se consume al entregar y cerrarla la revoca para todos.

Los **cupones de envío gratis** se crean en `/super/cupones` (código manual, negocio
opcional, expiración y activo). El cliente los canjea en `/cupones`; el crédito queda en su
cuenta y se aplica a un pedido eligiéndolo en el checkout (uno por pedido). Si el pedido se
cancela o no se surte, el crédito se devuelve.

Los pedidos guardan `reputation_amount`, `service_amount`, `platform_fee_rate`,
`platform_fee_amount`, `driver_commission_rate`, `driver_commission_amount`, `fulfiller_type` y
`fulfiller_id` como **snapshot**. En pedidos nuevos `platform_fee_rate` y `platform_fee_amount`
quedan en **0**; los pedidos históricos conservan sus valores. Los descuentos (promo/cupón) se
guardan como `discount_amount`/`discount_kind` y el `total` los refleja; el pago del repartidor
usa los valores de lista. La reputación (límite y puntos) se calcula sobre el **subtotal de
productos base**, sin servicio ni envío.

## Inteligencia de negocio (super admin)

El super admin tiene dos pantallas nuevas:

- **Rentabilidad** (`/super/inteligencia`): ventas app vs externas, GMV, ingreso de plataforma,
  subsidios, margen de contribución, take rate, ticket promedio, crecimiento contra el periodo
  anterior, insights accionables, productos/ticket, demanda por hora/día/zona, retención/cohortes,
  ROI por negocio y un rango de valoración estimado con múltiplos configurables.
- **Ventas externas** (`/super/ventas-externas`): registro manual e importación CSV de ventas por
  WhatsApp, teléfono, Instagram, Facebook u otro canal. La venta puede asociarse o no a un negocio.

Las ventas externas se suman a las **ventas totales** pero **no** al ingreso de plataforma. Solo se
registra el **costo de venta**; no hay libro de gastos operativos, así que la UI habla de margen
bruto/contribución, no de utilidad neta. La valoración es orientativa (múltiplos sobre ingreso y
GMV anualizados), no una valuación financiera formal.

API: `_super/analytics/{overview,growth,operations,businesses,valuation}` y
`_super/external-sales` (CRUD + `POST /import`).

## Tests

```bash
cd backend && npm test                # Jest + Supertest (unit + integración con Postgres)
cd backend && npm run test:coverage   # Igual + reporte y umbral de cobertura
cd backend && npm run lint:ci         # ESLint con 0 warnings
cd frontend && npm test               # Vitest + React Testing Library
cd frontend && npm run lint:ci        # ESLint con 0 warnings
cd frontend && npm run build          # Vite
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

Nginx sirve únicamente `radar.aytencargo.com` (`deploy/nginx/radar.conf`); no
declara el apex ni el dominio de delivery, que pertenecen al otro proyecto.
También hay un `server` por defecto para healthchecks por IP.

Cada server block principal (radar y el fallback por IP):

- `/api/` → proxy al backend (con `proxy_buffering off` y timeouts largos para **SSE**).
- `/images/` → volumen `uploads` (logos y fotos de productos).
- `/` → SPA con fallback a `index.html`.
- `/healthz` → 200 para healthchecks.

Las imágenes subidas viven en el volumen `uploads`, compartido entre `backend`
(escritura) y `frontend` (lectura). Sin TLS en el contenedor: la terminación TLS
se hace en el proxy inverso de la infraestructura.

Cuando se usa el reverse proxy compartido (`infra-proxy`, Caddy en la red externa
`proxy-net`), el frontend se alcanza como `radar-frontend:80` y **no debe publicar**
el puerto 80 del host (Caddy lo ocupa): define `HTTP_PORT` a un puerto libre
(ej. `8080`) y `HTTP_BIND=127.0.0.1` para que nginx no quede expuesto
directamente. Caddy conserva el `Host` original y enruta `radar.aytencargo.com`
a este frontend.

> **Convivencia con delivery:** el proxy necesita un bloque APP propio para
> `radar.aytencargo.com` apuntando a `radar-backend:5000` y `radar-frontend:80`
> (`APP_N_API_STRIP=0`). El wildcard `*.aytencargo.com` del bloque de delivery no
> captura radar: Caddy prioriza el host específico sobre el wildcard.

Nginx confía en `X-Forwarded-For` y `X-Forwarded-Proto` **solo** cuando el par
es una dirección privada (Caddy en `proxy-net` o LAN). Reescribe
`X-Forwarded-For` con la IP real del cliente y reenvía el esquema, de modo que
Express (`trust proxy`) obtiene `req.ip` y `req.protocol` correctos: los rate
limits por IP y la auditoría no se colapsan en una sola IP. Un cliente que
llegue directo a nginx no puede falsear esas cabeceras.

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
