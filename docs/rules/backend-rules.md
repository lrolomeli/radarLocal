# Reglas de Backend

Reglas específicas del backend (Express + PostgreSQL, ES modules). No aplican al frontend. Para el inventario de archivos ver `docs/file-inventory.md`; para levantar el proyecto ver `docs/guides/quick-start.md`.

## Stack y base de datos

- **ES modules** (`"type": "module"` en `package.json`): usar `import`/`export`, nunca `require`. Para `__dirname` usar `fileURLToPath(import.meta.url)`.
- **Sin ORM**: SQL directo con `pg`.
- **Una sola base de datos, todo en el esquema `public`**. Los negocios son filas en `businesses`, no esquemas. No hay multi-tenancy: no existe `resolveTenant`, `req.tenant` ni esquemas `tenant_<slug>`.

## Acceso a datos en rutas

- Usar **`req.db(text, params)`** para queries: adquiere un cliente del pool y lo libera por llamada (no soporta transacciones).
- Usar **`req.tx(async (query) => { ... })`** para transacciones: hace `BEGIN`/`COMMIT`/`ROLLBACK` sobre un cliente dedicado.
- No usar el pool global dentro de handlers; `req.db`/`req.tx` los inyecta el middleware de `src/boot/worker.js`.

## Routing

- Las rutas raíz son **fábricas** `() => router` y se montan en `createExpressApp`: `phoneRoutes()`, `authRoutes()`, `profileRoutes()`, `ordersRoutes()`, `driverRoutes()`, `superRoutes()`, `adminRoutes()`, `businessesRoutes()`.
- Prefijos: `/api` (público/cliente), `/api/admin` (admin de negocio), `/api/_super` (super admin).
- Los routers con params de negocio aplican `requireBusinessAccess` en `/businesses/:id`.
- `express.json({ limit: "5mb" })` es el body parser global. Los uploads usan `multer` en las rutas que correspondan.
- Endpoints de infraestructura viven en `worker.js`: `GET /health`, `GET /cp/:code` (proxy de códigos postales), `GET /geocode` (proxy de Google Maps). El fallback `GET *` sirve `index.html` para HTML y responde 404 JSON para el resto.

## Workers y clustering

`backend/index.js` usa el módulo nativo `cluster`.

- **Proceso primario** (`runPrimary`): valida `JWT_SECRET` y `DB_PASSWORD` (falla si faltan o tienen `CHANGE_ME`), crea un pool de admin (`max: 5`), corre migraciones (`runSetup`) + `seedCatalog`, y forka workers con stagger de 1s. Reinicia workers caídos tras 3s. Hace shutdown graceful por `SIGTERM` con timeout (`SHUTDOWN_TIMEOUT_MS`, default 10s).
- **Workers** (`startWorker`): cada uno crea su propio pool PG (`DB_POOL_PER_WORKER`, default 20), monta Express completo y escucha en `PORT` (default 5000).
- **Health check:** `GET /health` → `{ status, uptime, worker, sse_clients, postgres }`; responde 503 si Postgres falla.
- **Rate limit solo fuera de development**: `if (process.env.NODE_ENV !== "development") server.use(apiLimiter)`.
- **SSE entre workers**: el bus es local por worker. `publish` entrega localmente y envía `{ type: "sse_publish" }` al primary, que lo reenvía a los demás workers; cada worker ejecuta `publishLocal`. Así un pedido creado en un worker llega a clientes conectados a cualquier otro.

## Migraciones

- `db/setup.js` aplica cada migración una sola vez, con tracking en `schema_migrations` (idempotente). El array `MIGRATIONS` ordena `init.sql` + `db/migrations/*.sql`.
- **Nueva migración:** crear el archivo `.sql` y **registrarlo en el array `MIGRATIONS`** de `backend/db/setup.js`. Se aplica automáticamente al arrancar el primario.

## Capas

`routes/` (HTTP) → `src/services/` (reglas de negocio) → `src/repositories/` (SQL). Helpers transversales en `helpers/` (appLinks, distance, images, notifications, validate, whatsapp). Errores en `src/errors/`, utilidades en `src/utils/`.

## Autenticación

- **Login**: teléfono + contraseña → bcrypt → JWT (`JWT_SECRET`) → `Authorization: Bearer <token>`. Frontend lo guarda en localStorage.
- **Usuario global**: `public.users` (un solo rol global `is_super_admin`). Los roles por negocio viven en `public.business_members`; los repartidores en `public.drivers` (`active`).
- **Middleware** (`middleware/auth.js`): `authenticate`, `requireSuperAdmin`, `requireSuperKey`, `requireSuperKeyForMutations`, `requireBusinessAdmin`, `requireBusinessAccess` (super admin **o** admin del negocio), `requireDriver`, `requireNotSuspended`.
- **Clave del super admin:** `SUPER_ADMIN_SECURITY_KEY` (env, requerida al arrancar) se envía en el header `X-Super-Key`. `requireSuperKeyForMutations` la exige en toda mutación de `/api/_super`; `GET/HEAD/OPTIONS` solo requieren JWT de super admin. La comparación es timing-safe y nunca se expone al frontend.
- **Segundo factor opcional:** `POST /auth/login` responde `{ two_factor_required: true, ticket, methods }` solo si el usuario activó TOTP y/o código por email. Si no activó nada, el login es solo contraseña. El ticket es un JWT con `scope: second_factor` de 10 min.
- **Métodos:** TOTP (`totp_enabled`) y email OTP (`email_otp_enabled`, requiere `email_verified`). Si ambos están activos, el cliente elige método. `POST /auth/login/email-code` (`{ ticket }`) envía el código y `POST /auth/login/verify` (`{ ticket, method, code }`) valida; `/auth/login/totp` queda como alias.
- **Configuración self-service:** `GET /profile/security/status` devuelve ambos factores. TOTP vive en `GET/POST /profile/security/totp/*`; email en `POST /profile/security/email/enable`, `POST /profile/security/email/disable/code` y `POST /profile/security/email/disable` (`{ code }`). Todo requiere sesión; sin contraseña. Activar email exige correo verificado.
- **Cambio de contraseña:** `POST /profile/security/password` (`{ current_password, new_password }`) requiere sesión y la contraseña actual. La nueva debe tener entre 6 y 128 caracteres y ser distinta a la actual; se guarda con bcrypt. No invalida sesiones existentes (el JWT es stateless).
- **Códigos por email:** 6 dígitos, 10 min, 5 intentos, un solo uso, hasheados con HMAC. Máximo 5 envíos por 15 min por usuario/propósito. Sin SMTP en producción → 503; en desarrollo/test se devuelve `dev_code`.
- **Reset de segundo factor:** `POST /_super/users/:uid/reset-second-factor` (super admin + `X-Super-Key`) limpia TOTP y email OTP de usuarios no super admin. `/reset-totp` queda como alias. El segundo factor de un super admin se recupera con `make-superadmin --reset-second-factor` (o `--reset-totp`).
- **Migración inicial:** `reset-second-factors` apaga y limpia TOTP/email OTP de todas las cuentas existentes; los factores solo se activan manualmente.
- **Acciones de usuarios:** ya **no** piden TOTP por operación; quedan protegidas por la clave del panel. **Eliminar usuario** es definitivo: borra la cuenta, sus pedidos como cliente o repartidor, cupones, direcciones y reportes de fraude; no permite eliminar super admins ni la propia cuenta.
- **Teléfono del repartidor:** solo se expone al cliente en `GET /orders/mine` y `GET /orders/:id` mientras el pedido está en curso (`accepted`, `at_store`, `on_the_way`, `arrived`). `serializeOrder` (`orderEvents.js`) borra `driver_phone` salvo que se pida con `includeDriverPhone` y el status sea activo. El super admin puede verlo en `GET /_super/orders` con `forceDriverPhone`, junto con emails de cliente/repartidor (`includeContacts`); el SSE y los demás roles no reciben emails.

## Negocios de autoservicio

- **Alta por el usuario:** `POST /api/businesses` (autenticado y no suspendido) crea el negocio con `active = false`, lo asigna como `admin` en `business_members` y marca `publication_requested_at`. La solicitud es el propio negocio inactivo; no hay tabla aparte.
- **Alta por el super admin:** `POST /api/_super/businesses` usa la misma validación y mapeo que el autoservicio, pero crea el negocio publicado (`active = true`) y sin membresía.
- **Mínimos:** nombre y slug. Categoría, ubicación, descripción, logo, banner, horario y tiempo de entrega son opcionales.
- **Una solicitud pendiente por cuenta:** índice único parcial `businesses(created_by) WHERE active = false AND publication_requested_at IS NOT NULL`. Un segundo intento devuelve `409 business_request_pending`.
- **Panel del admin:** `GET /api/admin/businesses?mine=1` devuelve las membresías incluyendo negocios inactivos. `getUserRoles` también los incluye para que el usuario pueda entrar a `/admin/:id` y ver “Mis negocios”.
- **Activación:** solo el super admin publica/despublica con `PUT /api/_super/businesses/:id`. Al publicar se limpia `publication_requested_at` y se guarda `published_at`; al despublicar también se limpia la solicitud.
- **Re-solicitar:** `POST /api/admin/businesses/:id/publication-request` vuelve a marcar la solicitud si el negocio está inactivo.
- **Cancelar:** `DELETE /api/admin/businesses/:id` solo funciona para el creador, con negocio inactivo y sin pedidos.
- **Visibilidad:** un negocio inactivo no aparece en directorio, mapa, búsqueda ni storefront; su panel administrativo sí es accesible para sus admins.
- **Notificaciones:** al crear o re-solicitar se avisa al super admin por correo, WhatsApp, Telegram y SSE (`business_request`); al publicar se avisa por correo a los admins del negocio.

## Consentimiento y reclamo de negocios

- **Separación:** `businesses.consent_status` (`unverified`/`pending`/`approved`) autoriza el uso de datos; `business_members` es solo la vinculación operativa a una cuenta. Un negocio puede estar `approved` sin usuario vinculado.
- **Alta de autoservicio:** `POST /api/businesses` exige `terms_accepted: true` y `terms_version` igual a la versión vigente de `business_terms`. Guarda `legal_acceptances` (`context = business_create`) y marca `consent_status = approved`, `consent_source = self_registration` dentro de la misma transacción.
- **Alta por super admin:** crea el negocio en `unverified`. El consentimiento se obtiene después con un reclamo aprobado o con `PUT /_super/businesses/:id` (`consent_status = approved`, `consent_source = offline`).
- **Reclamo:** `POST /api/businesses/:slug/claim` usa `authenticateOptional`, acepta reclamantes con o sin cuenta y exige términos de negocio. Crea `business_claims` en `pending` y pasa el negocio a `pending`. Un solo reclamo pendiente por negocio.
- **Reclamo con cuenta:** si hay sesión, el servicio carga el usuario y sobrescribe `claimant_name`, `phone` y `email` con los datos de la cuenta; guarda `user_id`. El cliente solo envía `terms_accepted`/`terms_version`. `GET /_super/business-claims` devuelve `user_id`, `user_first_name`, `user_last_name`, `user_email` y `user_phone` para que el super admin identifique la cuenta.
- **Aprobación manual:** `GET /_super/business-claims` y `PUT /_super/business-claims/:id` (`action: approve|reject`). Aprobar marca `consent_status = approved`, `consent_source = claim`; si el reclamo tiene `user_id`, lo agrega a `business_members` como `admin`. Rechazar devuelve el negocio a `unverified`.
- **Versiones legales:** `src/legal/versions.js` es la fuente de verdad. El cliente envía su `terms_version`; si no coincide, el backend responde `400 terms_version_mismatch`.
- **Evidencia:** `legal_acceptances` guarda `document`, `version`, `context`, `subject_type`, `subject_id`, `ip`, `user_agent` y `accepted_at`. Se registra en registro (`client_terms` + `privacy`), solicitud de repartidor (`driver_terms`), alta de negocio (`business_terms`) y reclamo (`business_terms`).
- **Visibilidad:** `storefrontService` expone `consent_status`; la página pública muestra el bloque de consentimiento al final (después de `CatalogRequestNotice`): "Comercio aliado" si está `approved`, "Reclamo en revisión" si está `pending` y "Perfil del negocio" con CTA "Reclamar perfil" si está `unverified`. No usar el término "no verificado".

## Home: visibilidad y orden manual

- **Columnas:** `businesses.home_hidden` (oculto del home) y `businesses.home_position` (orden manual). Un negocio oculto sigue visible en `/negocios`, `/mapa` y la búsqueda; solo desaparece del home.
- **Orden:** el home usa únicamente `home_position` (absoluto). Un negocio cerrado puede quedar arriba de uno abierto. Los negocios nuevos reciben `MAX(home_position) + 1` al crearse.
- **API:** `GET /api/businesses?home=1` filtra ocultos y ordena por `home_position, id`; `GET /api/businesses/product-stacks` usa el mismo orden y exclusión. El directorio, mapa y búsqueda no cambian.
- **Mutaciones:** `PUT /api/_super/businesses/:id` acepta `home_hidden`. `PUT /api/_super/businesses/home-order` recibe `{ ids }` con la lista completa de negocios, sin duplicados, y persiste `0..N-1` dentro de una transacción.

## Modal de la home

- **Configuración:** claves en `settings`: `late_night_modal_enabled`, `late_night_modal_title`, `late_night_modal_body`, `late_night_modal_cta` y `late_night_modal_business_slug` (default `tiendita-abarrotes`). `GET/PUT /api/_super/settings` las expone y valida (título 120, texto 2000 y CTA 60 caracteres; slug con formato válido).
- **API pública:** `GET /api/config/late-night-modal` devuelve `enabled`, `title`, `body`, `cta` y `business` (`name`, `slug`, `banner`, `logo`). El negocio se resuelve con `findBySlug(activeOnly: true)`; si no existe o está inactivo, `enabled = false` y `business = null`.
- **Uso:** el modal solo aparece si `enabled = true` y hay negocio activo; el CTA navega a `/{slug}`. El texto no se cachea en el cliente más allá de TanStack Query; al guardar en super admin se invalida `["late-night-modal"]`.

## Chat interno

- **Modelo:** `chat_threads` (un hilo por `thread_type` + `reference_id`, con `business_id` y `customer_id`), `chat_messages` (`sender_uid`, `sender_role` `customer|business|super`, `body`) y `chat_reads` (`thread_id`, `user_id`, `last_read_at`). `thread_type` es `order` u `order_request`.
- **Solicitudes:** cada `order_request` crea su hilo y un primer mensaje con el texto original; la migración `chat.sql` hace el backfill de las existentes. Los pedidos del carrito crean el hilo al abrir el chat.
- **Acceso:** cliente dueño (`customer_id`), admin del negocio (`business_members.role = admin`) o super admin. Los tres pueden leer y escribir en el mismo hilo.
- **Activo:** se puede escribir solo si el pedido está en `pending`, `accepted`, `at_store`, `on_the_way` o `arrived`, y la solicitud está en `pending`. Cerrado = historial visible y `POST` responde `409 chat_closed`.
- **API:** `POST /api/chat/threads` (`type`, `reference_id`), `GET /api/chat/threads/:id/messages`, `POST /api/chat/threads/:id/messages`, `POST /api/chat/threads/:id/read`, `GET /api/chat/inbox` y `GET /api/chat/unread`. `inbox/unread` aceptan `scope=client|business` y `business_id`.
- **No leídos:** por usuario y por hilo; `GET /api/chat/unread` devuelve `{ total, orders, order_requests }`. Abrir el hilo actualiza `chat_reads`.
- **SSE:** al enviar se publica `chat_message` a `super`, `business:{business_id}` y `user:{customer_id}`; el cliente invalida `["chat"]`.
- **Límites:** mensajes de 1 a 1000 caracteres; `chatLimiter` limita 30 mensajes por minuto por IP.

## Repartidores

- **Servicios:** `driverService.js` es una fachada; la lógica vive en `driverProfileService.js`, `driverRequestService.js`, `driverDeliveryService.js` y `driverExpiryService.js`. Nivel y reputación se gestionan en `driverLevelService.js` y `driverRatingService.js`. Las notificaciones propias del repartidor viven en `driverNotificationService.js`.
- **Nivel por puntos:** `drivers.level_points` es acumulativo; el nivel se deriva con `T(n) = 20n + 2n²` (nivel 1 = 22, 5 = 150, 10 = 400, 50 = 6000, 150 = 48000). El tope 150 es interno y no se muestra en la UI.
- **Puntos por entrega:** `estrellas × 4 × factor_tiempo`, medidas desde `accepted_at` hasta `delivered_at`. Factores: ≤20 min 1.5, ≤35 min 1.25, ≤50 min 1, ≤70 min 0.75, >70 min 0.5. Sin calificación se asumen 5 estrellas. Máximo 30 puntos.
- **Ajuste por calificación:** al entregar se otorgan puntos provisionales con 5 estrellas. Al calificar el cliente se recalcula la entrega y se aplica la diferencia al nivel; la reputación visible solo cambia con la calificación real.
- **Penalizaciones:** rechazo o estancamiento −20 puntos; devolución fallida −40 puntos y +1 a `reputation_penalty_count`. No hay bloqueo automático por nivel ni reputación.
- **Reputación:** promedio de calificaciones 1–5 de clientes (`driver_ratings`). Una calificación por pedido entregado, solo el cliente dueño. `rating_average = max(0, rating_sum / rating_count − 0.5 × reputation_penalty_count)`. Sin calificaciones se muestra “Nuevo”.
- **Calificar entrega:** `POST /api/orders/:id/rating` con `{ rating: 1..5, comment? }`. Solo pedido `delivered`, dueño y una sola vez. Devuelve promedio, conteo y ajuste de puntos.
- **Solicitudes directas:** `GET /driver/orders/requests` devuelve solo pedidos `pending` con `requested_driver_id = uid`, sin `driver_id` y con oferta vigente. Incluye `offer_expires_at`, distancias, envío y ganancia estimada. El panel del repartidor usa esta ruta; `GET /driver/orders/available` se conserva por compatibilidad pero ya no se usa en la UI.
- **Nivel y reputación no restringen solicitudes:** cualquier repartidor activo, disponible y dentro de cobertura puede recibir y aceptar pedidos. Nivel y reputación solo ordenan y ayudan al cliente a elegir.
- **Progreso del repartidor:** `GET /driver/me` devuelve `level`, `level_points`, `level_floor_points`, `next_level_points`, `points_to_next_level`, `rating_average` y `rating_count`. No devuelve el total de niveles.
- **Super admin — órdenes:** `GET /api/_super/orders` acepta `active=1` (estados `pending/accepted/at_store/on_the_way/arrived`), `status=<estado>` o `status=a,b,c`, y `business_id`. No aplica filtro de zona. Devuelve contactos completos de cliente y repartidor (teléfono, email, reputación/nivel y estado del repartidor).
- **Distancias del repartidor:** `driverSummary.toSummary` calcula `distance_to_store_km` = base del repartidor → comercio y `distance_to_customer_km` = comercio → domicilio del cliente, ambas en línea recta (Haversine).
- **Ganancia del repartidor:** las órdenes activas (`GET /driver/orders/active`) y las respuestas de aceptar/avanzar/entregar incluyen `earnings` y `earnings_breakdown` (`distance_fee` + `driver_commission`). El total es `service_amount` (envío + comisión del repartidor). La comisión de Aytencargo es aparte y se remite mensualmente.
- **Multi-orden (mismo negocio):** un repartidor puede tener hasta `driver_max_active_orders` (default 3) entregas activas (`accepted/at_store/on_the_way/arrived`). Con lote activo solo puede aceptar pedidos del **mismo negocio**; otro negocio → 403 `driver_other_business`; exceder el tope → 409 `driver_max_active_orders`. La validación corre dentro de una transacción con `SELECT ... FOR UPDATE` sobre la fila del repartidor para evitar carreras. `POST /driver/orders/at-store-batch` (`{ business_id }`) mueve a `at_store` en bloque todos los `accepted` de ese negocio; `on_the_way → arrived → delivered` siguen siendo por pedido. `driver/me` expone `max_active_orders` y `active_orders_count`; `listAvailable` marca cada resumen con `from_current_business`.
- **Timeout de estancados:** `driverService.expireStalledOrders` libera a `pending` los pedidos `accepted/at_store/on_the_way` con `updated_at` más viejo que `driver_stall_timeout_minutes` (default 30) y penaliza al repartidor (−1 punto, bloqueo en nivel 0). **No aplica a `arrived`.** Corre lazy al leer `driver/me`, solicitudes y activos; idempotente por el `UPDATE ... WHERE updated_at < ...`.
- **Oficinas de Aytencargo:** tabla `offices` (nombre, dirección, lat/lng, teléfono, horario y activa) con CRUD en `/api/_super/offices`. `driver/me` devuelve solo las activas en `offices`; el frontend calcula la más cercana usando la base del repartidor. La vista está en `/super/oficinas` y Ajustes ya no contiene datos de oficina.

## Pedidos y reputación

- **Visibilidad del negocio (`active` vs `orders_paused`):** `businesses.active` (solo super admin) **despublica**: el negocio sale del directorio, mapa, búsqueda y su storefront da 404, y sus pedidos se rechazan. `businesses.orders_paused` (admin del negocio, tab "Tienda") **pausa**: el negocio sigue visible como cerrado (`is_open = hours.open && !orders_paused`), se bloquea el add-to-cart en el cliente y `validateAndPrice` rechaza `quote`/`create`/`update` con `403 orders_paused` (antes del check de horario). Los flags son independientes; al reactivar (`active=true`) se conserva el valor de `orders_paused`.
- **Tarifas de envío:** en Aytencargo el envío lo define cada repartidor con su radio de cobertura y su tarifa por bloques (`ceil(distancia_total_m / delivery_block_meters) × delivery_block_price`). Defaults por repartidor: 250 m / $5; editables en `/repartidor/precio-envio`. La distancia es la ruta completa base del repartidor → negocio → cliente. Sin repartidor elegido, el pedido se crea con envío `$0` y total sin envío. La venta directa conserva su configuración propia (`direct_delivery_*`).
- **Comisión de Aytencargo:** setting global `platform_fee_rate` (default **5%**) editable en `/super/ajustes` y expuesto en `GET /api/config`. Se cobra al **cumplidor** sobre el subtotal de productos: repartidor en pedidos Aytencargo y negocio en autogestión. El cliente paga `productos + service_amount + platform_fee_amount`. El repartidor define su `risk_fee_pct` (default **5%**, renombrado a comisión en la UI) y su tarifa por tramo; el costo por tramo no cambia. Los pedidos guardan `service_amount`, `platform_fee_rate/amount`, `driver_commission_rate/amount`, `fulfiller_type` y `fulfiller_id` como snapshot.
- **Ledger de comisión:** `platform_fee_charges` acumula un cargo por pedido **entregado** (idempotente por `order_id`) y `platform_fee_payments` registra pagos; el saldo se calcula FIFO. `period` es el mes de entrega y `due_at` el fin de mes + `platform_fee_grace_days` (default 7). La mora marca `commission_blocked` en repartidores o negocios; el bloqueo se quita al liquidar. Los pedidos cancelados, no surtidos o con fraude no generan cargo. `store`/`pickup` requieren `self_fulfillment_status = 'approved'`; el admin solicita y el super admin aprueba/rechaza/suspende/restaura.
- **Autoasignación y espera:** sin repartidor elegido y con `auto_assign=true`, el pedido se cotiza con envío estimado (`ceil(distancia_m / 250) × 5` + 5% de comisión del repartidor) y se marca `orders.delivery_fee_estimated`. Al aceptar se recalcula el envío real. Mientras espera, el repartidor acumula `+1` punto de nivel cada 5 minutos (`orders.driver_wait_bonus_points`), que se paga al entregar. Declinar siempre resta 20 puntos y el pedido se reofrece al siguiente repartidor disponible, excluyendo al que declinó.
- **Canales de cumplimiento:** `orders.fulfillment_channel` es `aytencargo` (default), `store` o `pickup`. En `store`/`pickup` el negocio necesita `self_fulfillment_status = 'approved'`; `store` además requiere `direct_sales_enabled` y `pickup` requiere `pickup_enabled`. En estos canales el cliente paga productos + envío propio (`direct_delivery_*`) o nada en pickup + la misma comisión de Aytencargo (5%). El cargo se acumula en `platform_fee_charges` al entregar y se revierte al cancelar o no surtir. Los pedidos Aytencargo no tienen rango de negocio; el repartidor define radio y precio. El pedido guarda `fulfillment_channel` y los snapshots de comisión. Los pedidos `store`/`pickup` se excluyen de `driverService.listRequests`/`listAvailable` y del `accept`; el admin del negocio los avanza con `POST /api/admin/businesses/:id/orders/:orderId/status` (`store`: `pending → accepted → on_the_way → delivered`; `pickup`: `pending → accepted → delivered`).
- **Máximo de artículos por pedido:** `orderService.validateAndPrice` rechaza con `400 too_many_items` si `ceil(Σ cantidades) > order_max_items` (default 10). Configurable por el super admin en `PUT /api/_super/settings` (`order_max_items`, entero 1–1000), expuesto al cliente en `GET /api/config` y aplicado como UX en el carrito.
- **Límite acumulado (saldo pendiente):** el límite del cliente no es por pedido, sino un tope sobre la suma de pedidos **sin pagar**. `orderService.validateAndPrice` bloquea si `Σ base de reputación de pedidos activos (pending/accepted/at_store/on_the_way/arrived) + base nueva > límite` → 403 `reputation_limit`. La **base de reputación** se guarda por pedido en `orders.reputation_amount` = **subtotal de productos base** (sin servicio ni envío). `delivered` (pagado en efectivo), `cancelled` y `unfulfilled` no cuentan. El nivel/límite salen de `helpers/reputation.js` (1 punto = $1 de base de reputación entregado).
- **Curva de niveles:** umbral acumulado geométrico `basePoints · growthFactor^(nivel-1)` (default `25 · 2^(nivel-1)`: nivel 1 a 25, 2 a 50, 3 a 100, 4 a 200, 5 a 400…). Configurable con las settings `reputation_base_points` y `reputation_points_growth`; el nivel no tiene tope. El **límite inicial (nivel 0)** y el **tope máximo de compra** se editan por el super admin en `PUT /api/_super/settings` (`reputation_base_limit`, `reputation_max_order`); el escalón (`reputation_limit_step`, 25) queda fijo y el límite inicial no puede superar el tope.
- **Concurrencia:** `create` y `update` ejecutan `validateAndPrice` dentro de la transacción tras `SELECT uid FROM users ... FOR UPDATE`, para que dos pedidos simultáneos no rebasen el saldo. En `update` se pasa `excludeOrderId` para no contar el propio pedido dos veces.
- **Quote:** `POST /orders/quote` devuelve `reputation.{points, level, limit, outstanding, available}`.
- **Perfil:** `GET /me` devuelve `reputation.{points, level, limit, level_floor, next_level_points, points_to_next_level, negative_points, suspended, suspended_permanent, suspended_until, suspension_reason}` (el progreso al siguiente nivel usa `helpers/reputation.js` `reputationProgress`).
- **Negocios exentos:** si `businesses.reputation_exempt` es `true` (autorizado por un super admin vía `PUT /_super/businesses/:id`), `validateAndPrice` **no** aplica el límite; el `quote` expone `reputation_exempt: true`. Los puntos de reputación se siguen otorgando al entregar.
- **Puntos negativos (concepto):** saldo **independiente** de los positivos (`users.reputation_negative_points`); no se restan entre sí. Su efecto es **suspender** la cuenta. Ver `docs/specs/reputation.md`.
- **Suspensión:** 1 punto negativo vigente → 1 semana; ≥2 → permanente. `users.suspended` / `suspension_reason` / `suspended_until` / `suspended_permanent`; `services/suspension.js` (`isSuspended`, `lockAndAssertNotSuspended`) centraliza la evaluación. Al expirar la fecha se considera inactiva sin tarea programada. Se **permite** login y `/me`; se **bloquean** `quote`/`create`/`update` (middleware `requireNotSuspended` + defensa en `orderService`). Cancelar y leer pedidos sigue permitido.
- **Fraude y devoluciones:** `POST /driver/orders/:id/report-fraud` (multipart, `arrived`, descripción + capturas) marca el pedido `unfulfilled` **sin restaurar stock** y crea una tarea en `fraud_reports` (`pending_return`). `POST /driver/fraud-reports/:id/complete` con el `orders.delivery_code` (que se entrega en oficinas) completa: sanciona al cliente (recálculo de suspensión) y paga al repartidor (`delivery_fee` + `commission_share%` + 1 punto). Si pasa `driver_return_timeout_days` (default 3, expiración lazy al listar), el reporte pasa a `failed`: sin pago ni sanción al cliente y el repartidor pierde 1 punto (con bloqueo si llega a 0). El punto negativo es **definitivo e irrevocable**; el historial vive en `fraud_reports` y nunca se borra.

## Solicitudes de pedido libre

- **Entidad separada:** `order_requests` (folio `SOL-*`). No son pedidos: no tocan `orders`,
  productos, stock, reparto, comisión, reputación ni analítica. No aplican límite de reputación ni
  máximo de artículos.
- **Solo usuarios logueados:** `POST /api/order-requests` exige `authenticate` + `requireNotSuspended`.
  El cliente solo envía `business_id` y `message`; `contact_phone` se toma de `users.phone` como
  snapshot.
- **Validación:** mensaje de 5 a 1000 caracteres; máximo 5 solicitudes por usuario en 60 minutos
  (además del `orderRequestLimiter` por IP). El negocio debe estar `active`, sin `orders_paused` y
  sin `commission_blocked`.
- **Estados:** `pending` → `attended` / `cancelled` (se permite reabrir a `pending`). Al atender o
  cancelar se guarda `handled_by` y `handled_at`; `internal_note` es privada del negocio/super.
- **Rutas:** `GET /api/order-requests/mine`; bandeja del negocio en
  `/api/admin/businesses/:id/order-requests` (con `pending-count` y `POST .../:requestId/status`);
  bandeja global en `/api/_super/order-requests` (filtros `status`, `business_id`, `q`, paginación)
  y `POST /api/_super/order-requests/:id/status`. Las mutaciones del super exigen `X-Super-Key`.
- **SSE:** `order_request_created` / `order_request_updated` a `super`, `business:<id>` y
  `user:<uid>`.
- **Notificaciones:** admins del negocio por correo + WhatsApp; super admins por WhatsApp + Telegram.
  Sin WhatsApp automático al cliente. La bitácora `notifications` guarda `order_request_id`.
- **UI:** el formulario vive en la página del negocio para usuarios logueados; los invitados solo
  ven el CTA de WhatsApp. La confirmación informa que la respuesta llegará desde el número oficial
  **33 2892 3965** (`VITE_OFFICIAL_WHATSAPP`, default `523328923965`).

## Errores y validación

- Lanzar `AppError` y subclases (`Unauthorized`, `Forbidden`, `NotFound`, `Conflict`, `Validation`, `TooManyRequests`).
- Envolver handlers async con `asyncHandler` para que las promesas rechazadas lleguen a `errorHandler`.
- `middleware/errorHandler.js` traduce errores de PostgreSQL, JWT, Multer y `AppError` a JSON con el status adecuado. Es el último middleware montado.
- Validar inputs con `helpers/validate.js` (body/params/query) y su parser de paginación.

## Notificaciones

- **Todas las notificaciones** (OTP, email de verificación, emails y WhatsApp de pedidos) pasan por `helpers/notifications.js` y `src/services/notificationService.js`; las de negocios viven en `src/services/businessNotifications.js`. Nunca inline.
- **Remitente:** el `From` es `MAIL_FROM` (default `soporte@aytencargo.com`, fallback a `SMTP_USER`); `SMTP_USER` es solo la credencial SMTP. `MAIL_REPLY_TO` define las respuestas. Proveedor recomendado **Brevo** (`smtp-relay.brevo.com:587`), no Gmail: el dominio `aytencargo.com` está autenticado en Brevo (SPF `spf.sendinblue.com` + DKIM `brevo1/brevo2`), y enviar por Gmail con `From` del dominio rompe la alineación DMARC y cae en spam. Brevo prohíbe usar su login SMTP como remitente.
- Al **crear un pedido**: el cliente recibe **solo correo** de confirmación; los **admins del negocio** reciben **correo + WhatsApp**; los super admins **solo WhatsApp**. Los cambios de estado posteriores sí notifican al cliente por ambos canales.
- Al **crear un pedido con repartidor elegido**, solo ese repartidor recibe correo y SSE `order_available`. Los pedidos sin asignar **no** se notifican a repartidores: se avisa al super admin por Telegram para su gestión. Rechazo, timeout y liberación tampoco vuelven a notificar al pool.
- Sin SMTP/Twilio configurados, el envío se **omite** y se registra en `notifications` con `status='skipped'`.
- **Enlaces directos:** cada notificación incluye un enlace a la pantalla correspondiente dentro de la app (email: botón HTML + URL en el `text`; WhatsApp: URL al final del cuerpo). Los construye `helpers/appLinks.js` a partir de `APP_URL` (prod = `https://aytencargo.com`). Para pedidos de admin/super el enlace usa `?order=<id>` y la lista resalta/desplaza la tarjeta; para solicitudes de repartidor usa `/super/usuarios?view=requests&q=<teléfono>`.
- **Telegram (alertas al operador):** `helpers/telegram.js` (`sendTelegram`, `isTelegramConfigured`, `superTelegramEntries`) y `src/services/superAlerts.js` centralizan avisos cortos con enlace al **grupo** definido por `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` (admite varios chat_id por coma; `TELEGRAM_DISABLED=true` los apaga). Si falta config, `superTelegramEntries` devuelve `[]` y no se registra nada. Eventos: pedido nuevo, cancelación del cliente, no surtido, solicitud de repartidor, fraude reportado, pedido sin repartidor en zona, pedido liberado por inactividad, devolución fallida, cliente suspendido y pedido pendiente sin aceptar. Los envíos usan `parse_mode: HTML` y se auditan en `notifications` con `channel='telegram'`.
- **Pedido pendiente sin aceptar:** `src/services/orderAlerts.js` (`alertUnacceptedOrders`) avisa al grupo cuando un pedido lleva más de `ORDER_PENDING_ALERT_MINUTES` (default 10, `0` desactiva) sin repartidor. Corre en el proceso **primary** (intervalo de 60 s) para no duplicar avisos entre workers y es idempotente por `orders.alerted_pending_at`.

## Imágenes

- `helpers/images.js` guarda en `frontend/public/images/<slug>/<subdir>` (dev) o `UPLOADS_DIR`/`ASSETS_DIR` (producción) y devuelve la URL pública. Nginx sirve `/images/` desde el volumen `uploads` con fallback a las imágenes del build.
- **Procesamiento con `sharp`:** `saveImageFile` corrige orientación EXIF, redimensiona con `fit: "inside"` sin agrandar y recomprime a WebP q80. Presets por `subDir`: `productos` 1200×1200, `logo` 512×512, `banner` 1920×1080, `menu` 1600×2400. Un buffer no decodificable lanza `ValidationError` (400).
- **Límites de subida:** `MAX_UPLOAD_BYTES` (20 MB) para imágenes; las rutas de logo/banner/menú/producto aplican `imageFileFilter` (solo `image/webp|jpeg|png|gif|avif`). El CSV de productos conserva su propio multer (5 MB).
- **Descarga:** las imágenes se sirven públicamente desde `/images/...`; el panel las descarga en el cliente con el helper `downloadImage` sin endpoint adicional. Se descarga la versión WebP optimizada, no el archivo original.
- **Menú del negocio:** `business_menu_images` guarda hasta 20 páginas ordenadas por `position`; el admin las gestiona en `/api/admin/businesses/:id/menu` (`GET`, `POST` multipart `images`, `PUT /order` y `DELETE /:imageId`). `getStorefront` las expone como `menu_images` y el cliente las muestra y descarga individualmente. Al eliminar una página se borra también su archivo con `removeImageFile`.

## Env vars

- `backend/.env` **no** entra al contenedor automáticamente: cada variable nueva que lea el backend debe mapearse EXPLÍCITAMENTE en `docker-compose.yml` (servicio `backend` → `environment:`).
- Variables requeridas al arrancar: `JWT_SECRET`, `DB_PASSWORD` y `SUPER_ADMIN_SECURITY_KEY` (el primario aborta si faltan o valen `CHANGE_ME`).
- Lista completa: `.env.example`.
