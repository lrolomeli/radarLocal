# Inventario de Archivos

Inventario funcional de todos los archivos del proyecto, agrupados por directorio. Cada entrada indica la responsabilidad del archivo dentro del sistema.

> **Mantenimiento:** cuando agregues, renombres o elimines archivos, actualiza este documento en el mismo PR (igual que los contratos de API).

---

## Raíz

| Archivo | Función |
|---|---|
| `README.md` | Visión general, quick start, super admin, tests, Docker/nginx y stack. |
| `docker-compose.yml` | Servicios `db` (PostgreSQL 16), `backend` (API cluster) y `frontend` (build Vite + nginx), volumen `uploads` compartido. |
| `.env.example` | Plantilla de variables de entorno (DB, auth, Twilio, SMTP, Maps, Gemini, marca, assets). |
| `.gitignore` | Excluye `node_modules`, `.env`, `dist`, `coverage`, `backups`, `tmp` y artefactos de agentes. |
| `.dockerignore` | Excluye del contexto de build de Docker los archivos innecesarios. |
| `.editorconfig` | Reglas de estilo de editor compartidas. |
| `.opencodeignore` | Oculta a opencode dependencias, builds, datos dinámicos y secretos. |
| `package.json` | Atajos npm raíz (`dev`, `test`, `monitor`, `backup`, `restore`, `deploy`, `create:superadmin`) que invocan los scripts. |
| `AGENTS.md` | Guía de trabajo para agentes: reglas universales + índice de documentación. |

### `scripts/`

| Archivo | Función |
|---|---|
| `dev.sh` | Levanta backend (`:5000`) + frontend (`:5173`) en background con PID/logs en `tmp/`; `start/start:network/stop/status/restart/logs`. |
| `run-all-tests.sh` | Batería unificada: backend lint+Jest, frontend tests+lint+build, health checks; modos `unit`/`docker`; `--quiet` propaga fallos. |
| `backup.sh` | Backup de DB (`pg_dump` vía Docker) + `.env` + imágenes; retención 10 y envío opcional a `BACKUP_RECEIVER_URL`. |
| `restore.sh` | Lista y restaura backups; `DROP DATABASE ... WITH (FORCE)` + recreate; soporta `--dry-run`. |
| `deploy.sh` | Backup previo (`RUN_BACKUP=0` lo omite), `git pull --ff-only`, `docker compose up -d --build --wait` y smoke check (`DEPLOY_HEALTH_URL`). |
| `synthetic-check.js` | Health checks a `BASE_URL` (`/health`, `/api/config`, `/api/businesses`, `/api/businesses/featured`). |
| `server.js` | Receptor de backups (POST tar.gz con checksum sha256); `PORT`/`DEST` configurables por env. |

### `deploy/nginx/`

| Archivo | Función |
|---|---|
| `ecomdelivery.conf` | Server blocks para `aytencargo.com` (home + app), redirect 301 de `delivery.aytencargo.com` y fallback por IP; incluye el snippet común. |
| `locations.conf` | Locations compartidas: `/api/` con SSE sin buffering, `/images/` desde el volumen `uploads` con fallback al build, `/healthz` y fallback SPA. |

### `.github/workflows/`

| Archivo | Función |
|---|---|
| `ci.yml` | CI: backend (Postgres 16 + `npm ci` + audit de producción + `lint:ci` + Jest con cobertura), frontend (audit + `lint:ci` + Vitest + build) y validación/build de Docker. |

---

## Backend (`backend/`)

### Raíz

| Archivo | Función |
|---|---|
| `index.js` | Punto de entrada: carga `.env`, registra handlers de errores y arranca el cluster (primary o worker). |
| `Dockerfile` | Imagen `node:20-alpine`; instala dependencias de producción, copia el código y arranca `node index.js` en el puerto 5000. |
| `.dockerignore` | Excluye `node_modules`, `tests`, `coverage`, `.env` y logs del contexto de build. |
| `.eslintrc.json` | Configura ESLint (ES2022, ESM, Jest) con reglas de estilo y límites de complejidad, líneas y anidamiento. |
| `jest.config.js` | Configura Jest: entorno node, tests en `tests/**/*.test.js`, setup de env, timeout 30s, 1 worker y cobertura con umbral global. |
| `package.json` | Metadatos, scripts (`start`, `dev`, `test`, `lint`, `make:superadmin`) y dependencias del backend. |

### `backend/middleware/`

| Archivo | Función |
|---|---|
| `auth.js` | Middlewares JWT: `authenticate`, `authenticateOptional` (adjunta el usuario si el token es válido, sin bloquear), `requireSuperAdmin`, `requireSuperKey`, `requireSuperKeyForMutations`, `requireBusinessAdmin`, `requireBusinessAccess`, `requireDriver` y `requireNotSuspended`. |
| `errorHandler.js` | Traduce errores de PostgreSQL, JWT, Multer y AppError a respuestas JSON con el status adecuado. |
| `rateLimiter.js` | Limitadores en memoria para API, auth, SMS, buzón de sugerencias y solicitudes de pedido libre, con bypass por header `x-load-test-key`. |

### `backend/helpers/`

| Archivo | Función |
|---|---|
| `appLinks.js` | Construye los enlaces absolutos a la app (desde `APP_URL`) que se insertan en notificaciones: pedido del cliente/admin/super, solicitudes de pedido libre, pedidos disponibles, solicitud de repartidor o de negocio, reputación, devoluciones, cuenta y marca del negocio. |
| `analytics.js` | Fechas, periodos, granularidad y filtros compartidos de inteligencia de negocio (`from`/`to`/`all`/`business_id`). |
| `business.js` | Helpers de negocio compartidos por las dos altas: `SLUG_RE`, `RESERVED_SLUGS`, `cleanCategory`, `validateBusinessPayload`, `validateNewBusiness` (mínimos nombre/slug), `parseFulfillmentFields` (pickup/domicilio), `parseDirectSalesFields` (legacy) y `buildBusinessCreateData`. |
| `distance.js` | Calcula la distancia en km entre dos coordenadas con la fórmula de Haversine. |
| `delivery.js` | Calcula el envío por distancia: `ceil(distancia_m / blockMeters) × blockPrice` (no depende de la cantidad ni del tipo de producto); `blockMeters`/`blockPrice` son configurables (defaults 100 m / $4). |
| `pricing.js` | Comisión de plataforma (`computePlatformFee`), comisión del repartidor (`computeDriverCommission`), `computeRiskFee` (alias histórico) y `DEFAULT_COMMISSION_RATE` legacy. Los precios se manejan a base. |
| `driverPricing.js` | Tarifa del repartidor por bloques (`ceil(distancia_m / delivery_block_meters) × delivery_block_price`), `risk_fee_pct` (comisión del repartidor), cobertura por radio y desglose servicio + comisión. Defaults: 250 m / $5 / 5%. |
| `reputation.js` | Reputación del cliente: `levelThreshold` (umbral acumulado `25·2^(nivel-1)`), `reputationLevel` (nivel por umbrales), `reputationLimit` (`min(1000, 125 + 25·Σ)`) y `reputationProgress` (piso del nivel y puntos para el siguiente). |
| `driverReputation.js` | Nivel del repartidor: umbral `20n + 2n²`, cálculo de nivel/progreso, puntos por entrega según estrellas y tiempo, penalizaciones y `commissionShare`. |
| `images.js` | Procesa y guarda imágenes subidas con `sharp` (rota EXIF, redimensiona por tipo, WebP q80) en `frontend/public/images/<slug>/<subdir>` y devuelve su URL pública; expone `MAX_UPLOAD_BYTES`, `imageFileFilter` y `removeImageFile` (borrado seguro dentro de `/images`). |
| `market.js` | Categorías fijas del Mercado, normalización del nombre de producto y validación de fecha de compra. |
| `notifications.js` | Envía OTP por Twilio Verify y correos de verificación por SMTP; expone transportador y helpers. |
| `orderText.js` | Formato compartido de importes y resumen de pedido para correos/WhatsApp (`money`, `itemsSummary`, `orderText` con el canal de entrega). |
| `telegram.js` | Canal Telegram: envía mensajes cortos con enlace al grupo del operador (`sendTelegram`), expone `isTelegramConfigured`/`telegramChatIds` y arma la entrada de auditoría `superTelegramEntries`. |
| `validate.js` | Middleware de validación declarativa de body/params/query y helper de paginación. |
| `whatsapp.js` | Genera el enlace `wa.me` de contacto para entrenamiento de repartidores con mensaje prellenado. |

### `backend/routes/` — raíz

| Archivo | Función |
|---|---|
| `auth.js` | `/api/auth/*` y `/api/me`: registro, login con segundo factor (TOTP o email), envío de código por email, verificación de email, reenvío y perfil con roles. |
| `businesses.js` | `/api/config` (tarifas de envío y `platform_fee_rate`), `/api/config/late-night-modal` (texto y negocio enlazado del modal de la home), `POST /api/businesses` (alta de negocio por autoservicio), `/api/businesses` (acepta `?home=1` con orden manual y sin ocultos), `/api/businesses/featured`, `/api/businesses/product-stacks`, `/api/businesses/products` (búsqueda), `/api/map/businesses` y detalle por slug. |
| `driver.js` | (legacy; la UI ya no lo expone) `/api/driver/*`: perfil con nivel/reputación, disponibilidad, zona/precio, solicitudes directas, activos, historial, accept/reject/release, transiciones, entrega con código, `unfulfilled`, recolección en bloque, fraude y devoluciones. |
| `orders.js` | `/api/orders/*`: cotización, creación, listado, detalle, edición, cancelación, calificación del repartidor (`/:id/rating`) y SSE `/events`. |
| `orderRequests.js` | `/api/order-requests` (crear solicitud de pedido libre) y `/api/order-requests/mine` (mis solicitudes). |
| `chat.js` | Chat interno: resolver/crear hilo por pedido o solicitud, listar/enviar mensajes, marcar leído, bandeja (`inbox`) y mapa de no leídos (`unread`). |
| `coupons.js` | `/api/coupons/mine` (mis créditos) y `/api/coupons/redeem` (canje de código). |
| `market.js` | `/api/market/*`: categorías, feed público de compras, historial propio, alta de compra con perfil verificado, reportes, búsqueda de negocios, compras/estadísticas por negocio y autocompletado de productos. |
| `social.js` | `/api/places` (cercanos, crear, mis lugares, pendientes por confirmar y confirmar), `/api/discover` y `/api/explorer/*` (rangos y perfil). |
| `businessRequests.js` | `POST /api/business-requests`, `GET /api/business-requests/mine` y `GET /api/invites/:token`: alta asistida y validación de invitaciones. |
| `socialContent.js` | `/api/*`: reseñas, feed/posts, likes, comentarios, follows, guardados, listas, perfiles y reportes sociales. |
| `suggestions.js` | `POST /api/suggestions`: buzón público con auth opcional, nombre/contacto opcionales y mensaje obligatorio (máx. 2000), protegido por rate limit. |
| `phone.js` | `/api/phone/send-code` y `/api/phone/verify-code`: OTP por Twilio o fallback local, devuelve token. `/api/phone/twilio-events`: webhook de Event Streams con el estado de entrega de los SMS (firma validada, persistido). |
| `profile.js` | `/api/profile/addresses/*` (CRUD y dirección activa), `/api/profile/become-driver` (solicitud para ser repartidor), `/api/profile/security/status`, `/api/profile/security/password` (cambio con contraseña actual) y `/api/profile/security/totp/*` + `/api/profile/security/email/*` para el segundo factor de la propia cuenta. |

### `backend/routes/admin/`

| Archivo | Función |
|---|---|
| `index.js` | Router `/api/admin`: aplica `authenticate`, monta submódulos y `requireBusinessAccess` en `/businesses/:id`. |
| `ai.js` | IA del negocio: estado, parseo de catálogo desde texto y extracción de texto desde imagen (multer). |
| `brand.js` | Marca del negocio: sube logo o banner. |
| `menu.js` | Menú del negocio: lista, sube (multipart, hasta 20), reordena y elimina páginas de `business_menu_images`. |
| `business.js` | `PUT /businesses/:id`: ajustes del negocio (nombre, slug, categoría, pausa de pedidos `orders_paused`, imágenes del catálogo `catalog_images_enabled`, ubicación, horario y configuración de venta directa `direct_*`); `POST /businesses/:id/publication-request` (re-solicitar activación) y `DELETE /businesses/:id` (cancelar solicitud propia). |
| `businesses.js` | `GET /businesses`: lista todos si es super admin, o solo los que administra el usuario (con campos completos); `?mine=1` fuerza solo membresías, incluyendo negocios inactivos. |
| `categories.js` | CRUD de categorías del negocio: listar, crear, renombrar y eliminar. |
| `orders.js` | Lista pedidos del negocio, expone el conteo de venta directa pendiente (`pending-store-count`), marca un pedido como no surtido (`unfulfilled`) con motivo y avanza pedidos de venta directa (`pending → accepted → on_the_way → delivered`) con `POST /businesses/:id/orders/:orderId/status`. |
| `orderRequests.js` | Bandeja de solicitudes de pedido libre del negocio: listar, conteo de pendientes y cambiar estado/nota interna. |
| `products.js` | CRUD de productos, export/import CSV y operaciones bulk. |
| `groupings.js` | CRUD de agrupadores por negocio con imagen y asignación de productos (many-to-many). |
| `units.js` | `GET /businesses/:id/units`: lista las unidades de venta activas. |

### `backend/routes/super/`

| Archivo | Función |
|---|---|
| `index.js` | Router `/api/_super`: centraliza `authenticate` + `requireSuperAdmin`, expone `POST /security/verify`, `GET /dashboard` y exige `X-Super-Key` en las mutaciones antes de montar dashboard, businesses, business-claims, offices, units, orders, users, settings, coupons y suggestions. |
| `dashboard.js` | `GET /dashboard`: conteos y listas cortas para el dashboard de escritorio (pedidos activos, negocios por publicar, usuarios recientes y solicitudes de repartidor). |
| `offices.js` | CRUD de oficinas de Aytencargo (`GET/POST/PUT/DELETE /offices`) con nombre, dirección, lat/lng, teléfono, horario y activa. |
| `businesses.js` | CRUD de negocios (slug, horario, `reputation_exempt`, `orders_paused`, `home_hidden`, consentimiento, configuración `direct_*`), publicación/despublicación con `publication_pending`, datos del solicitante, miembros y subida de logo/banner; `PUT /businesses/home-order` guarda el orden manual completo del home; requiere super admin. |
| `businessRequests.js` | `GET/PUT /business-requests` y `GET/POST/DELETE /invites`: bandeja de altas, contacto y invitaciones del super admin. |
| `businessClaims.js` | `GET /business-claims` (filtrable por `status`) e `GET /businesses/:id/claims`; `PUT /business-claims/:id` aprueba o rechaza manualmente un reclamo y actualiza `consent_status` del negocio. |
| `orders.js` | Lista paginada de pedidos globales con búsqueda (`q`), filtros `active`/`status`/`business_id`/`driver_id`/`from`/`to`, `limit`/`offset` y envelope `{ orders, total, limit, offset, has_more }`; el detalle (`/:id`) devuelve contactos completos. Ejecuta `accept`, `delivered` y `unfulfilled`. |
| `orderRequests.js` | Bandeja global de solicitudes de pedido libre: listar con filtros/paginación, conteo de pendientes y cambiar estado/nota interna. |
| `units.js` | CRUD de unidades de venta, con reset de presets y validación de key/step. |
| `users.js` | Listado y consulta de usuarios, `promote`, asignar/quitar negocio, `make-driver`, `driver-level` (nivel de reputación), suspensión manual (`suspension`), reset de segundo factor (`reset-second-factor`, alias `reset-totp`) y eliminación definitiva. |
| `settings.js` | `GET/PUT /settings`: lee y actualiza settings globales (comisión de Aytencargo `platform_fee_rate`, gracia `platform_fee_grace_days`, auto-suspensión `platform_fee_auto_suspend`, envío por bloques `delivery_block_meters`/`delivery_block_price`, límites de reputación, ajustes de repartidor/oficina y cada cuántas entregas se otorga el cupón de lealtad). La comisión se calcula al vuelo; no hay recálculo ni columna derivada. |
| `coupons.js` | CRUD del super admin para `/_super/coupons` (código manual, descripción, negocio opcional, expiración y activo) con conteo de canjes; los cupones de sistema (bienvenida/lealtad) son de solo lectura (solo activar/desactivar). |
| `suggestions.js` | `GET /_super/suggestions`: bandeja de solo lectura con búsqueda por mensaje, nombre, contacto o datos de la cuenta; devuelve nombre/contacto resueltos y metadatos de la cuenta. |
| `analytics.js` | `GET /_super/analytics/{overview,growth,operations,businesses,valuation}`: métricas, series, productos, demanda, retención, ROI por negocio, insights y valoración con filtros de periodo/negocio. |
| `externalSales.js` | CRUD y listado de `/_super/external-sales` (ventas WhatsApp/otros canales) e importación CSV con preview (`dry_run`), validación por fila y commit transaccional. |

### `backend/src/boot/`

| Archivo | Función |
|---|---|
| `worker.js` | Arranque cluster: el primary corre migraciones/seed y forka workers; el worker crea la app Express, `req.db`/`tx` y shutdown. |

### `backend/src/repositories/`

| Archivo | Función |
|---|---|
| `addressRepository.js` | CRUD de direcciones del usuario; marca la activa y reasigna la más reciente al eliminar. |
| `businessRepository.js` | CRUD de negocios (incluye `delivery_enabled`, `pickup_enabled`, `reputation_exempt`, `catalog_images_enabled`, `active`, `orders_paused`, `home_hidden`, `home_position`, `created_by`, `publication_requested_at` y `published_at`), búsqueda por slug, conteos, gestión de `business_members` y `reorderHome`. |
| `categoryRepository.js` | CRUD de categorías por negocio, `ensure` por nombre y desasignación de productos al borrar. |
| `driverRepository.js` | Alta/actualización de repartidores, disponibilidad, zona/precio por bloques y riesgo, nivel, listado notificable (con reputación), bloqueo e historial. |
| `fraudReportRepository.js` | CRUD de `fraud_reports` (tareas de devolución/historial): crear, listar por repartidor, pendientes expiradas y transiciones `complete`/`fail`. |
| `orderRepository.js` | CRUD de pedidos y `order_products`, folio `AYT-*`, `delivery_code`, estados, totales, snapshot de `reputation_amount`, calificación del pedido (`driver_ratings`), nivel/reputación del repartidor, `findForSuper`/`countForSuper` y `countForBusiness`. |
| `orderRequestRepository.js` | CRUD de `order_requests`: folio `SOL-*`, listados por usuario/negocio/super, conteos de pendientes y actualización de estado/nota. |
| `chatRepository.js` | CRUD de `chat_threads`, `chat_messages` y `chat_reads`: contexto de hilo, mensajes, bandeja, mapa de no leídos y seed del mensaje original de solicitudes. |
| `phoneVerificationRepository.js` | Persistencia de códigos/tokens de verificación telefónica y conteo reciente por número. |
| `productRepository.js` | CRUD de productos por negocio, bulk delete/disponibilidad, opciones (`product_option_types`/`values`) y `attachGroupingIds` (agrupadores del producto). |
| `groupingRepository.js` | CRUD de agrupadores por negocio y asignación/reemplazo de sus productos vía `grouping_products` (many-to-many). |
| `officeRepository.js` | CRUD de `offices`: todas, activas, por id, crear, actualizar y eliminar. |
| `menuImageRepository.js` | CRUD de `business_menu_images`: listar ordenado, crear lote, eliminar y persistir el orden de las páginas del menú. |
| `marketRepository.js` | CRUD de `market_purchases` y `market_purchase_reports`: feed, historial, compras por negocio, estadísticas simples, búsqueda de negocios, autocompletado, límite diario y duplicados. |
| `businessRequestRepository.js` | CRUD de `business_registration_requests` e `invite_tokens`: solicitudes, bandeja, límite 24 h, usos/expiración de invitaciones y revocación. |
| `placeRepository.js` | Lugares: búsqueda cercana, deduplicación por `place_key`/geohash, creación comunitaria, confirmaciones, publicación y descubrimiento. |
| `socialRepository.js` | Reseñas, posts, likes, comentarios, follows, guardados, listas, perfiles y reportes sociales. |
| `settingsRepository.js` | Lee settings globales (comisión de plataforma `getPlatformFeeConfig`, máximo de artículos por pedido `getOrderMaxItems`, config del repartidor con `maxActiveOrders`, timeout de estancados, timeout de ofertas `getDriverOfferTimeoutMinutes` y `getLoyaltyCouponOrders`) y hace upsert de valores. |
| `couponRepository.js` | CRUD de `coupons` (con conteo de canjes y cupones de sistema `system_kind`/`covers_service`, `findSystemCoupon`) y de `coupon_redemptions`: crear, buscar por código, listar por usuario, créditos disponibles por negocio (deduplicados por código), contar por cupón/usuario, marcar usado y restaurar. |
| `suggestionRepository.js` | Crea sugerencias (con `user_id` opcional) y lista la bandeja con datos resueltos de la cuenta, búsqueda y orden por fecha descendente. |
| `analyticsRepository.js` | Agregados de inteligencia de negocio: totales, series, top productos, productos sin venta, demanda por hora/día, zonas, pedidos perdidos, retención/cohortes, ROI por negocio y ventas externas por negocio. |
| `externalSalesRepository.js` | CRUD, listado paginado con filtros, resumen e inserción masiva de `external_sales` con su negocio resuelto. |
| `unitRepository.js` | CRUD de `unit_definitions`, presets y generación de key a partir del nombre. |
| `userRepository.js` | Búsquedas por uid/email/teléfono, alta, verificación, password, listado admin, TOTP/email OTP/super admin, puntos de reputación y `setSuspension` (estado de suspensión del cliente). |

### `backend/src/services/`

| Archivo | Función |
|---|---|
| `aiService.js` | Integración con Gemini: parsea catálogos de texto a JSON y extrae texto de imágenes. |
| `authService.js` | Registro/login con bcrypt+JWT, segundo factor multi-método (TOTP/email) con ticket de 10 min, roles del usuario, verificación de email y perfil (`getMe` con `reputation` y factores). |
| `driverService.js` | Fachada del repartidor: reexporta perfil, solicitudes, disponibles, activos, transiciones, entregas, expiraciones y reputación. |
| `driverProfileService.js` | Perfil, disponibilidad, zona/precio por bloques y comisión del repartidor, bloqueo por comisión pendiente, nivel actual, progreso al siguiente nivel y reputación del repartidor. |
| `driverRequestService.js` | Solicitudes directas (`listRequests`), disponibles (`listAvailable`), resúmenes con distancias/ganancia y notificación al repartidor elegido. |
| `driverDeliveryService.js` | Aceptar, rechazar, liberar, avanzar estados, entregar con código y marcar no surtido; calcula envío al aceptar y expone `earnings`. |
| `driverExpiryService.js` | Expira ofertas directas y libera pedidos estancados, con recálculo de totales, penalizaciones y alertas. |
| `driverShared.js` | Constantes y helpers compartidos del repartidor (estados activos, bloqueo, conteos y `safeNotify`). |
| `driverNotificationService.js` | Correos/notificaciones propias del repartidor (`order_available` al elegido y bloqueo temporal). |
| `driverLevelService.js` | Nivel por puntos: sumar/restar puntos, otorgar puntos de entrega y fijar nivel desde super admin. Sin bloqueos automáticos. |
| `driverRatingService.js` | Reputación del repartidor: calificar pedido entregado, recalcular puntos de la entrega, agregados de calificaciones y penalización de 0.5 por devolución fallida. |
| `driverBatchService.js` | Recolección en bloque de pedidos de un mismo negocio (`atStoreBatch`: mueve a `at_store` todos los `accepted` del repartidor en esa tienda). |
| `driverSummary.js` | Resumen de pedido para el repartidor: distancia base↔comercio, comercio↔cliente y desglose de ganancia (envío base + riesgo + comisión). |
| `eventsService.js` | Pub/sub SSE local con canales, heartbeat y `publishLocal`; `publish` reenvía eventos entre workers del cluster por IPC. |
| `hoursService.js` | Normaliza y evalúa horarios de negocio por timezone; valida apertura con `validateBusinessHours`. |
| `notificationService.js` | Envía y registra notificaciones por email (SMTP), WhatsApp (Twilio) y Telegram: pedidos, estados, modificaciones, espera de repartidor, solicitudes de pedido libre y solicitudes de repartidor. Los correos de suspensión/devolución viven en `suspensionNotifications.js`; los de negocio en `businessNotifications.js`; los del repartidor en `driverNotificationService.js`. |
| `orderCheckoutService.js` | `validateAndPrice` (cotización, stock, cupones, reputación, pickup sin envío, domicilio propio con `delivery_fee` del negocio y sin repartidor; el canal legacy `aytencargo` conserva la tarifa del repartidor) y `listAvailableDrivers` para el flujo legacy. |
| `driverAutoAssignService.js` | Autoasignación: ofrece pedidos `auto_assign` pendientes al mejor repartidor disponible al crear la orden o al habilitar disponibilidad, con reserva atómica de `requested_driver_id` y notificación SSE/email. |
| `businessNotifications.js` | Avisos de negocios: solicitud de alta/activación al super admin y publicación a los admins del negocio. |
| `platformFeeService.js` | Cargos de la comisión de Aytencargo por pedido entregado, cancelación, saldo FIFO por cumplidor (repartidor o negocio), pagos manuales, mora, suspensión y reactivación. |
| `businessSelfFulfillmentService.js` | Solicitud, aprobación, rechazo, suspensión y restauración del permiso de tienda independiente/pickup. |
| `superAlerts.js` | Alertas inmediatas al grupo del operador por Telegram (mensaje corto + enlace): pedido nuevo, cancelación del cliente, no surtido, solicitud de repartidor o de negocio, solicitud de pedido libre, fraude, sin repartidor en zona, liberado por inactividad, devolución fallida, cliente suspendido y pendiente sin aceptar. |
| `orderAlerts.js` | `alertUnacceptedOrders`: avisa al grupo cuando un pedido pendiente supera `ORDER_PENDING_ALERT_MINUTES` sin repartidor; idempotente por `orders.alerted_pending_at`. |
| `orderEvents.js` | Serializa pedidos (detalle y resumen, incluyendo `fulfillment_channel`, `service_amount`, `platform_fee_rate`/`platform_fee_amount`, `driver_commission_rate`/`driver_commission_amount` y `fulfiller_type`/`fulfiller_id`) y publica eventos SSE a super, negocio, cliente y repartidores. |
| `discountService.js` | Resuelve el descuento del pedido a partir de un cupón: los de bienvenida condonan envío + comisión y los de envío/lealtad solo el envío; valida el crédito y devuelve `discount_kind`/`discount_amount`. |
| `couponService.js` | Cupones: canje manual por código (`redeem`, bloqueado para los cupones de sistema), mis créditos (`listMine`), disponibilidad por negocio, otorgamiento automático (`grantWelcome` al registrarse y `grantLoyalty` cada N entregas), sincronización del crédito al pedido y restauración al cancelar/no surtir. |
| `orderAccess.js` | Acceso a pedidos y stock: `loadOrderForUser` (proyección por rol), `applyStock` (descuento/reposición) e `isBusinessAdmin`. |
| `orderReputation.js` | Regla del límite de reputación del cliente: `ACTIVE_ORDER_STATUSES`, `getReputation` (points/level/limit/outstanding/available) y `assertWithinReputationLimit` (saldo acumulado + subtotal). |
| `storeFulfillmentService.js` | Canales de cumplimiento: resuelve `pickup`, `delivery` (domicilio propio del negocio, con `delivery_fee`) y el legacy `aytencargo`/`store` para pedidos históricos; gestiona el avance de pedidos pickup (`pending → accepted → ready → delivered`) y delivery (`pending → accepted → out_for_delivery → delivered`). |
| `orderService.js` | Cotiza (tarifa/distancia/horario/pausa y canal `aytencargo`/`store`) y crea, modifica, cancela, acepta, entrega o declara pedidos; valida, descuenta y repone stock; rechaza negocios con `orders_paused`; al crear exige una dirección registrada con pin (`address_without_location`), sin verificación GPS de proximidad. Agrega la línea de servicio redondeada al subtotal y guarda `reputation_amount` = subtotal de productos base (sin servicio ni envío). Bloquea el pedido si el saldo pendiente acumulado (pedidos activos sin pagar + nueva base de reputación) supera el límite; crea/modifica bajo lock del usuario y rechaza cuentas suspendidas (`suspended`). |
| `marketService.js` | Mercado v1: valida y crea compras con perfil verificado, límite diario, duplicados, check-in y anonimato; feed, historial, conteos por negocio y reportes. |
| `businessRequestService.js` | Alta asistida: candado de teléfono, 1 solicitud/24 h, invitaciones con prellenado, vínculo con perfiles de comunidad y estados del super admin. |
| `placeService.js` | Pines comunitarios: validación de perfil, check-in, deduplicación por celda, confirmaciones, publicación al umbral, privacidad de ubicación y XP/misiones. |
| `socialService.js` | Reglas sociales: reseñas con compra verificada y agregado de rating, posts, likes, comentarios, follows, guardados, listas, perfiles, reportes y XP por reseñas/votos útiles. |
| `orderRequestService.js` | Solicitudes de pedido libre: validación del mensaje y negocio, límite de 5/hora, creación, listados, cambio de estado y avisos SSE/notificaciones. Al crear siembra el hilo de chat con el mensaje original. |
| `chatService.js` | Chat interno: acceso por cliente/negocio/super, resolución de hilos por pedido/solicitud, validación de mensajes (1–1000), bloqueo de chats cerrados, bandeja, no leídos y publicación SSE `chat_message`. |
| `orderRequestNotifications.js` | Avisos de una nueva solicitud de pedido libre: correo + WhatsApp a admins del negocio y WhatsApp a super admins, con enlace a la bandeja. |
| `fraudReportService.js` | Reporte de fraude y devoluciones: `reportFraud` (evidencia + pedido a `unfulfilled` sin reponer stock), `completeReturn` (código de oficina → sanción definitiva al cliente + pago/punto al repartidor), `expireStaleReturns` (timeout → fallo y penalización al repartidor) y `recomputeCustomerSuspension`. |
| `suspension.js` | Evalúa si una cuenta está suspendida (`isSuspended`) y bloquea bajo lock al operar pedidos (`lockAndAssertNotSuspended`); centraliza la regla de suspensión temporal/permanente. |
| `suspensionNotifications.js` | Correos de suspensión al cliente (`notifyCustomerSuspended`) y de devolución no entregada al repartidor (`notifyDriverReturnFailed`); ambos también avisan al grupo por Telegram. |
| `productService.js` | Valida y mapea productos (incluido `stock` y opciones); importa/exporta CSV y crea lotes. |
| `groupingService.js` | CRUD de agrupadores por negocio con imagen y reemplazo de productos. |
| `businessMenuService.js` | Páginas del menú del negocio: valida el máximo de 20, guarda las imágenes con el preset `menu`, elimina archivos y persiste el orden. |
| `storefrontService.js` | Directorio público, pines de mapa, destacados, stacks de productos (home), búsqueda de productos y storefront por slug con distancia/horario; expone los precios base, `menu_images`, `reputation_exempt`, `catalog_images_enabled` (los stacks excluyen negocios sin imágenes y productos sin foto, mientras la búsqueda los conserva), `orders_paused` (que pliega `is_open` a cerrado) y `hours` (horario normalizado) del negocio. La vista `home` excluye `home_hidden` y ordena por `home_position`; los stacks usan el mismo orden. |
| `accountSecurityService.js` | Segundo factor self-service de cualquier cuenta: estado combinado, TOTP, activación/desactivación de email OTP y reset administrativo de ambos (`resetUserSecondFactor`). |
| `superUserService.js` | Gestión de usuarios por super admin: roles, asignación a negocios, alta de repartidor (sin zona), descarte de solicitudes y eliminación definitiva (protegida para super admins). Las mutaciones usan la clave del panel, no TOTP. |
| `totpService.js` | Genera secretos/URI otpauth/QR y verifica códigos TOTP de 6 dígitos. |
| `emailOtpService.js` | Genera, envía, valida y limpia códigos de email con HMAC, expiración, intentos y límite de envíos. |
| `superDashboardService.js` | Agrega los conteos y listas del dashboard super admin usando los repositorios de pedidos, negocios, usuarios y cupones. |
| `analyticsService.js` | Inteligencia de negocio: normaliza filtros, calcula KPIs, crecimiento, operación, ROI por negocio, valoración, insights y series con comparación contra el periodo anterior. |
| `analyticsInsights.js` | Reglas deterministas de insights (crecimiento, concentración, take rate, margen externo, recompra, pedidos perdidos, negocios en riesgo y calidad de datos). |
| `externalSalesService.js` | Validación y CRUD de ventas externas; parseo CSV con alias de encabezados, resolución de negocio por slug/nombre, preview y carga transaccional. |
| `officeService.js` | Valida y normaliza las oficinas (nombre, dirección, coordenadas, teléfono, horario y activa) y ejecuta el CRUD. |

### `backend/src/utils/` y `backend/src/errors/`

| Archivo | Función |
|---|---|
| `utils/asyncHandler.js` | Wrapper que captura promesas rechazadas de handlers y las pasa a `next`/errorHandler. |
| `utils/phone.js` | Utilidades para normalizar teléfonos y extraer solo sus dígitos. |
| `errors/AppError.js` | Clases de error HTTP: `AppError` y subclases Unauthorized, Forbidden, NotFound, Conflict, Validation, TooManyRequests. |

### `backend/db/`

| Archivo | Función |
|---|---|
| `init.sql` | Esquema completo: users, businesses, products, orders, addresses, drivers, units, settings y verificaciones. |
| `setup.js` | Runner de migraciones idempotente que aplica `init.sql` y `db/migrations` según `schema_migrations`. |
| `migrations/notifications.sql` | Crea la tabla `notifications` (bitácora de envíos email/WhatsApp por pedido) con sus índices. |
| `migrations/order-number-seq.sql` | Crea la secuencia `order_number_seq` para folios legibles `AYT-000123`. |
| `migrations/business-category.sql` | Agrega la columna `businesses.category` (giro del negocio) usada por las pills de `/negocios`. |
| `migrations/address-int-num-notes.sql` | Agrega `addresses.int_num` (número interior) y `addresses.notes` (referencias de entrega). |
| `migrations/users-driver-request.sql` | Agrega `users.driver_requested` y `users.driver_requested_at` (solicitudes para ser repartidor). |
| `migrations/driver-zone-pricing.sql` | Agrega radio de cobertura y fórmula de precio a `drivers`, y `driver_offer_timeout_minutes`. |
| `migrations/order-driver-offer.sql` | Agrega `orders.requested_driver_id`, `driver_offer_expires_at` e índice para solicitudes directas. |
| `migrations/driver-level-rating.sql` | Agrega nivel, agregados de reputación y `driver_ratings`; migra niveles y actualiza el tope a 150. |
| `migrations/driver-level-points.sql` | Agrega `level_points`, puntos por pedido, progreso de nivel y limpia bloqueos automáticos. |
| `migrations/order-auto-assign.sql` | Agrega `orders.auto_assign` e índice parcial para pedidos pendientes autoasignables. |
| `migrations/commission-mode.sql` | (Histórica) Agregó `commission_mode`, snapshots de riesgo y `risk_fee_pct` en `drivers` (default 5% tras la migración de comisión unificada). |
| `migrations/business-commissions-pickup.sql` | (Histórica) Permiso de tienda independiente/pickup y primer ledger de comisión de negocio; sustituido por `platform-fee.sql`. |
| `migrations/pending-order-estimate-wait-bonus.sql` | Agrega `orders.delivery_fee_estimated` y `orders.driver_wait_bonus_points`. |
| `migrations/pricing-commission.sql` | (Superada) Antes creaba `commission_rate` y `products.public_price`; ahora es no-op. La comisión sale de `platform_fee_rate`. |
| `migrations/delivery-fee.sql` | (Superada) Creaba los settings del envío compuesto; `delivery-flat-rate.sql` los elimina al pasar el envío a tarifa fija por bloques de 100 m. |
| `migrations/delivery-flat-rate.sql` | Elimina los settings `delivery_meters_per_peso`, `delivery_peso_per_product` y `delivery_peso_per_kg`. |
| `migrations/delivery-block-config.sql` | Agrega los settings `delivery_block_meters` (default 100) y `delivery_block_price` (default 4) para el envío configurable por bloques. |
| `migrations/order-max-items.sql` | Agrega el setting `order_max_items` (máximo de artículos por pedido, default 10). |
| `migrations/reputation.sql` | Agrega `users.reputation_points`/`reputation_level` y settings de reputación. |
| `migrations/reputation-level-curve.sql` | Reemplaza `reputation_points_per_level` por `reputation_base_points` (25) y `reputation_points_growth` (2) para la curva geométrica de niveles. |
| `migrations/order-flow.sql` | Agrega `orders.delivery_code`, `at_store_at`, `on_the_way_at` y `arrived_at` con backfill del código. |
| `migrations/driver-reputation.sql` | Agrega reputación/bloqueo en `drivers`, `orders.commission_amount` (snapshot) y settings de repartidor. |
| `migrations/product-stock.sql` | Agrega `products.stock` (inventario, `NULL` = ilimitado) y `order_products.stock_tracked` (snapshot para reponer). |
| `migrations/business-reputation-exempt.sql` | Agrega `businesses.reputation_exempt` (negocios sin límite de reputación, autorizados por super admin). |
| `migrations/fraud-reports.sql` | Crea `fraud_reports` (tareas de devolución/historial), `users.reputation_negative_points`/`suspended_until`/`suspended_permanent` y el setting `driver_return_timeout_days`. |
| `migrations/drop-public-price.sql` | Elimina `products.public_price` (dato derivado); el precio público se calcula al vuelo. |
| `migrations/driver-batch-orders.sql` | Settings de multi-orden, timeout de estancados y oficina: `driver_max_active_orders`, `driver_stall_timeout_minutes`, `office_address`, `office_latitude`, `office_longitude`. |
| `migrations/twilio-message-events.sql` | Crea `twilio_message_events` (estado de entrega de SMS de Twilio Verify vía Event Streams) con índices por teléfono y estado. |
| `migrations/groupings.sql` | Crea `groupings` (agrupadores por negocio) y `products.grouping_id` (relación previa uno-a-muchos). |
| `migrations/grouping-products.sql` | Crea `grouping_products` (many-to-many), migra la pertenencia desde `products.grouping_id` y elimina esa columna. |
| `migrations/product-options.sql` | Crea `product_option_types` y `product_option_values` (atributos/variantes descriptivos). |
| `migrations/order-variant-label.sql` | Agrega `order_products.variant_label` (etiqueta de variante por línea). |
| `migrations/pricing-mode.sql` | Agrega `orders.pricing_mode` y `orders.reputation_amount` (snapshots de modo de precio y base de reputación) con backfill desde `subtotal`. |
| `migrations/pricing-mode-default.sql` | Cambia el default de `orders.pricing_mode` a `order_service` (el precio público es siempre precio base + línea «Servicio»). |
| `migrations/business-orders-paused.sql` | Agrega `businesses.orders_paused` (pausa temporal de pedidos del admin; el negocio sigue visible). |
| `migrations/first-order-promo.sql` | (Superada) Promo primera compra: agregaba `users.first_order_promo_available` y el setting `first_order_promo_enabled`. Reemplazada por `welcome-loyalty-coupons.sql`. |
| `migrations/coupons.sql` | Cupones de envío gratis: tablas `coupons` y `coupon_redemptions` y `orders.coupon_redemption_id`. |
| `migrations/welcome-loyalty-coupons.sql` | Cupones automáticos: `coupons.covers_service`/`system_kind`, cupones `AYT-BIENVENIDA` (envío+servicio) y `AYT-LEALTAD` (envío cada N), backfill de la promo anterior, quita el `UNIQUE (coupon_id, user_id)` y retira la promo (`users.first_order_promo_available`, setting y toggle). |
| `migrations/order-pending-alert.sql` | Agrega `orders.alerted_pending_at` (marca de la última alerta de pedido pendiente sin aceptar por Telegram). |
| `migrations/orders-created-index.sql` | Índice `orders(created_at DESC, id DESC)` para el listado paginado del super admin. |
| `migrations/welcome-coupon-backfill.sql` | Otorga el cupón de bienvenida a usuarios existentes sin canje previo (cuentas creadas antes del otorgamiento automático); idempotente. |
| `migrations/business-self-service.sql` | Agrega `businesses.created_by`, `publication_requested_at` y `published_at`; backfill de `published_at` y índice único parcial para una solicitud pendiente por cuenta. |
| `migrations/business-direct-sales.sql` | Agrega `businesses.direct_sales_enabled` y la configuración de envío propio (`direct_delivery_mode`, `direct_delivery_fixed_fee`, `direct_delivery_block_meters`, `direct_delivery_block_price`, `direct_delivery_max_distance_km`, `direct_delivery_time_estimate`). |
| `migrations/order-fulfillment-channel.sql` | Agrega `orders.fulfillment_channel` (`aytencargo`/`store`) y `orders.commission_rate` (snapshot histórico de la tasa aplicada). |
| `migrations/business-menu-images.sql` | Crea `business_menu_images` (páginas del menú del negocio, ordenadas por `position`). |
| `migrations/email-otp.sql` | Agrega `users.email_otp_enabled` y la tabla `email_otp_codes` para códigos de login/desactivación. |
| `migrations/reset-second-factors.sql` | Apaga y limpia TOTP/email OTP en todas las cuentas existentes (migración única). |
| `migrations/offices.sql` | Crea `offices` y migra la oficina única de `settings.office_*` como “Oficina principal”. |
| `migrations/drop-global-catalog.sql` | Elimina el catálogo global: índice y columna `products.catalog_id`, tabla `catalog_products` y el marcador del seed. |
| `migrations/drop-business-delivery-range.sql` | Elimina `businesses.delivery_max_distance_km`; el rango de Aytencargo deja de depender del negocio. |
| `migrations/suggestions.sql` | Crea `suggestions` (buzón público con `user_id` opcional, nombre, contacto y mensaje) e índice por fecha. |
| `migrations/business-catalog-images.sql` | Agrega `businesses.catalog_images_enabled` (mostrar u ocultar imágenes en el catálogo público, default `true`). |
| `migrations/business-home-order.sql` | Agrega `businesses.home_hidden` y `businesses.home_position`, backfill del orden y índice para el home manual. |
| `migrations/business-intelligence.sql` | Crea `external_sales` (ventas WhatsApp/otros canales), índices de analítica y settings de múltiplos para la valoración estimada. |
| `migrations/order-requests.sql` | Crea `order_requests` (solicitudes de pedido libre), su secuencia de folios y `notifications.order_request_id`. |
| `migrations/business-delivery-pickup.sql` | Agrega `businesses.delivery_enabled`, deja todas las tiendas en pickup, retira el canal `store` para pedidos nuevos y deja la comisión de plataforma en 0. |

### `backend/scripts/`

| Archivo | Función |
|---|---|
| `create-super-admin.js` | Crea la cuenta de super admin a partir de las variables `SUPER_ADMIN_*` del `.env` (verificada, sin OTP); si el teléfono/email ya existen solo avisa. Se ejecuta manualmente. |
| `make-super-admin.js` | CLI que otorga o revoca `is_super_admin` a un usuario por uid, email o teléfono. |

### `backend/tests/`

| Archivo | Función |
|---|---|
| `helpers/api.js` | Arranca la app con DB de prueba, cliente supertest y factories de usuarios, negocios, productos y drivers. |
| `helpers/db.js` | Crea la base de prueba, pool, TRUNCATE/reset de datos y helper de consultas. |
| `helpers/env.js` | Define variables de entorno de prueba: JWT, DB, OTP deshabilitado, WhatsApp off y uploads temporales. |
| `unit/distance.test.js` | Pruebas de Haversine: mismo punto, distancia GDL-Zapopan, distancias cortas y simetría. |
| `unit/pricing.test.js` | Pruebas de `computeServiceCommission` y `computeRiskFee`: techo a entero, comisión/riesgo configurables y casos 0. |
| `unit/reputation.test.js` | Pruebas de nivel y límite de reputación: umbrales, ejemplo del flujo, tope 1000 y config. |
| `unit/driverReputation.test.js` | Pruebas del repartidor: umbral de nivel, progreso, puntos por estrellas/tiempo, penalizaciones y comisión compartida. |
| `unit/driverPricing.test.js` | Pruebas de bloques de distancia, defaults del repartidor y desglose envío + riesgo. |
| `unit/fee.test.js` | Pruebas de `computeDeliveryFee`: default (bloques de 100 m a $4, redondeo arriba) y tamaño/precio de bloque configurables. |
| `unit/hours.test.js` | Pruebas de normalización y evaluación de horarios con timezone y `validateBusinessHours`. |
| `unit/totp.test.js` | Pruebas de TOTP: secreto base32, URI otpauth, verificación de códigos y QR data URL. |
| `unit/images.test.js` | Pruebas de `saveImageFile`: resize por tipo (producto, logo, banner y menú), salida WebP, sin agrandar y rechazo de buffers no-imagen. |
| `unit/whatsapp.test.js` | Pruebas de `driverTrainingLink` con link, query existente, teléfono alterno y sin datos. |
| `unit/analytics.test.js` | Pruebas de fechas/periodos/granularidad y reglas de insights de inteligencia de negocio. |
| `unit/externalSales.test.js` | Pruebas de normalización y validación de ventas externas (fechas, montos, canal). |
| `unit/telegram.test.js` | Pruebas de `helpers/telegram.js`: envío con HTML y enlace, multi chat, deshabilitado/sin config y entradas de auditoría. |
| `integration/auth.test.js` | Flujo teléfono→registro→login (email/teléfono), duplicados, token inválido y `GET /me` con roles. |
| `integration/driver-accept.test.js` | Aceptación atómica, validaciones de repartidor/zona, distancias comercio/cliente, listados con ganancia, release/delivered, historial y notificación solo al repartidor elegido. |
| `integration/driver-selection.test.js` | Zona/precio, repartidores disponibles, solicitudes directas, aceptación/rechazo, expiración de oferta y pedidos sin asignar. |
| `integration/driver-rating.test.js` | Separación nivel/reputación, calificaciones, promedio, ajuste de puntos, rechazo y devolución fallida. |
| `integration/super-orders.test.js` | Super admin: órdenes activas sin filtro de zona, filtros por estado y contactos completos de cliente/repartidor. |
| `integration/orders.test.js` | Cotización con envío compuesto, creación con totales del servidor, productos, edición/cancelación y notificaciones. |
| `integration/settings.test.js` | Settings del super admin: actualización de la comisión y precio con comisión calculado al vuelo en el storefront público. |
| `integration/commission-mode.test.js` | Modo `platform`/`driver_risk`, bloques, redondeo del riesgo, aceptación, autoasignación, venta directa y snapshots. |
| `integration/platform-fee.test.js` | Comisión unificada: cargo al entregar, cancelación, pagos FIFO, mora, suspensión/reactivación y ledger del repartidor. |
| `integration/pending-order-estimate.test.js` | Envío estimado en autoasignación, bono por espera, declinar con −20 y reoferta, y cancelación. |
| `integration/twilioWebhook.test.js` | Webhook de Event Streams de Twilio Verify: firma obligatoria, persistencia de delivered/undelivered, idempotencia y 503 sin configurar. |
| `integration/telegram-alerts.test.js` | Canal Telegram: pedido nuevo, sin repartidor en zona, cancelación, solicitud de repartidor y alerta idempotente de pendientes sin aceptar. |
| `integration/business-self-service.test.js` | Alta de negocio inactivo, roles, solicitud pendiente única, cancelación, publicación por super admin y storefront público. |
| `integration/store-direct-sales.test.js` | Canal de venta directa: cotización con la misma comisión de Aytencargo, envío fijo/bloques, rango propio, snapshot, exclusión de drivers y gestión del pedido por el admin de la tienda. |
| `integration/business-menu.test.js` | Menú del negocio: subida multipart, orden, borrado, exposición pública, límite de 20 páginas y acceso restringido al admin. |
| `integration/business-catalog-images.test.js` | Catálogo con/sin imágenes: default, toggle del admin, storefront público, exclusión de stacks, búsqueda con flag y acceso denegado. |
| `integration/business-home-order.test.js` | Home manual: ocultar negocios, orden absoluto con cerrados, alta al final y validación de permisos/payload del orden. |
| `integration/super-analytics.test.js` | Inteligencia de negocio: KPIs, series, insights, retención, ROI por negocio, ventas externas CRUD, CSV con errores y protección de mutaciones. |
| `integration/order-requests.test.js` | Solicitudes de pedido libre: creación, validaciones, negocio inactivo/pausado/bloqueado, límite por hora, permisos de negocio/super, estados y notificación auditada. |

---

## Frontend (`frontend/`)

### Raíz

| Archivo | Función |
|---|---|
| `Dockerfile` | Build multi-stage de la SPA con Node y servicio final en nginx; define ARGs/env de Vite y healthcheck. |
| `eslint.config.js` | Configuración flat de ESLint con reglas de React, hooks, jsx-a11y y límite de complejidad. |
| `index.html` | Punto de entrada HTML de la SPA; título de marca, viewport y contenedor `#root`. |
| `package.json` | Metadatos y scripts (`dev`, `build`, `preview`, `test`, `test:watch`, `lint`, `lint:ci`) con dependencias React 19, router, query y Maps. |
| `vite.config.js` | Configuración de Vite con plugins React/Tailwind, chunk vendor y proxy `/api` a `localhost:5000`. |
| `vitest.config.js` | Configuración de Vitest (jsdom, setup de jest-dom y `src/**/*.test.{js,jsx}`) para tests de frontend. |

### `frontend/public/`

| Archivo | Función |
|---|---|
| `images/fillogo.svg` | Logo de la marca (usado en header, auth, home, drawer y favicon). |
| `icons/` | Iconos PWA (`192`, `512`, maskable) y `apple-touch-icon` generados desde el logo. |
| `manifest.webmanifest` | Manifest de instalación PWA (nombre, colores, iconos, `standalone`). |
| `robots.txt` | Reglas de rastreo: público permitido; paneles y rutas privadas bloqueadas. |

### `frontend/src/`

| Archivo | Función |
|---|---|
| `App.jsx` | Define todas las rutas; las páginas se cargan con `lazy` (code splitting) y `*` renderiza `NotFoundPage`. |
| `config.js` | Expone variables de entorno (API, nombres, Maps, WhatsApp oficial), `HAS_GOOGLE_MAPS`, `DEFAULT_LOCATION`, `MAP_FOCUS_RADIUS_KM` y helpers de enlaces de WhatsApp. |
| `index.css` | Importa Tailwind y define tokens de tema `ate-*`, estilos base y animaciones globales. |
| `main.jsx` | Monta React con `ErrorBoundary` y providers de QueryClient, Router, Toast, Auth, Cart, MobileMenu, Location y HeaderTitle. |

### `frontend/src/pages/`

| Archivo | Función |
|---|---|
| `AccountPage.jsx` | Panel "Mi cuenta": datos del usuario, tarjeta de reputación, reenvío de verificación, accesos a direcciones, seguridad, cambio de contraseña, cupones y mis negocios, solicitud para ser repartidor y logout. |
| `AddressesPage.jsx` | Lista y gestiona direcciones del cliente (activar, editar, eliminar) con `AddressWizard` y confirmación. |
| `BusinessPage.jsx` | Escaparate público de un negocio por slug: catálogo por categorías en grid de 2 columnas (con imágenes o solo nombre y precio según `catalog_images_enabled`), chip de horario junto al estado con detalle semanal expandible, card de menú con vista previa y visor descargable por página, agregar al carrito, barra de carrito, aviso "Pronto estaremos de vuelta" y add-to-cart bloqueado si la tienda está pausada (`orders_paused`), badge "Sin límite de reputación" si está exento, aviso clickeable cuando falta cuenta o domicilio con pin que abre `AddressWizard`, y formulario de solicitud de pedido libre para usuarios logueados. |
| `CartPage.jsx` | Carrito: lista ítems con cantidad/nota, muestra solo el **subtotal** (precio base de productos) y dirige al paso de entrega o auth. Bloquea si el saldo pendiente (`["orders","mine"]`) más el subtotal de productos base supera el límite; no bloquea en negocios exentos (`reputation_exempt`). Sin domicilio con pin muestra `AddressRequiredModal`, que permite usar GPS o escribir la dirección sin salir del carrito. |
| `DeliveryStepPage.jsx` | Paso `/carrito/entrega`: elige entre pickup y domicilio propio del negocio según `fulfillment_mode`; pickup omite dirección y envío, domicilio muestra la dirección, el `delivery_fee` y el pedido mínimo. Sin repartidores. |
| `CheckoutPage.jsx` | Resumen del pedido: conserva edición de ubicación y cupón; muestra pickup o domicilio propio del negocio, el envío del negocio y el total, sin repartidor ni asignación automática. |
| `DirectoryPage.jsx` | Directorio público en `/negocios`: buscador de negocios, ubicación y lista de `BusinessCard`. |
| `HomePage.jsx` | Home + landing: hero de marca o saludo, pedidos en curso justo debajo del saludo, buscador de negocios y productos, previsualización del mapa con logos y botón circular de ubicación, carrusel “Cerca de ti”, aviso de negocio faltante con CTA de WhatsApp, pilas de productos y secciones de marca para invitados (incluye `BrandVision` con el buzón de sugerencias). |
| `AboutPage.jsx` | Página pública `/nosotros`: origen del emprendimiento, visión de reparto justo, quiénes somos, principios y buzón de sugerencias; enlaza al alta de negocio. |
| `LegalPage.jsx` | Página pública de documentos legales (`/terminos`, `/terminos-repartidor`, `/terminos-negocio`, `/aviso-de-privacidad`): renderiza las secciones de `content/legal/` con tokens `ate-*`. |
| `LoginPage.jsx` | Inicio de sesión por teléfono/correo y contraseña, con elección de segundo factor (TOTP o email) y aviso de email verificado. |
| `MapPage.jsx` | Mapa de negocios a pantalla completa (ocupa todo el alto bajo el header, sin card de conteo) con pines de logos; encuadra 500 m alrededor de la ubicación efectiva (o la default) y permite alejar/desplazar manualmente. Al entrar sin ubicación abre automáticamente el modal de ubicación (sin botones manuales en la vista) y el negocio seleccionado se muestra con `SelectedBusinessCard` superpuesto abajo. |
| `MyOrdersPage.jsx` | Lista los pedidos del cliente con tabs `En curso` / `Finalizados` (entregados, no surtidos y cancelados) y `Solicitudes` (pedidos libres con estado), estado, repartidor en curso, modificación y cancelación, escuchando SSE y con refresco de respaldo. |
| `OrderDetailPage.jsx` | Detalle de un pedido (`/mis-ordenes/:id`): `OrderCard` con checkpoint (`showProgress`), datos completos, repartidor, chat del pedido y acciones de modificar/cancelar si está pendiente. |
| `MessagesPage.jsx` | Bandeja central del cliente en `/mensajes`: hilos de pedidos y solicitudes, último mensaje, estado cerrado y no leídos. |
| `RegisterPage.jsx` | Registro en una sola pantalla: teléfono, código SMS, nombre, apellidos, correo y contraseña con toggle de visibilidad; aviso de Términos y Aviso de Privacidad. Conserva el flujo por pasos detrás de `SINGLE_SCREEN` para reactivarlo después. |
| `VerifyEmailPage.jsx` | Verifica el email mediante el token de la URL y muestra éxito/error con acceso a login. |
| `CouponsPage.jsx` | Página `/cupones`: canjea códigos de cupón y lista los créditos (bienvenida, lealtad y manuales) agrupados por código con conteo, estado, negocio y expiración. |
| `MarketPage.jsx` | Página `/mercado`: feed público de compras recientes, CTA para registrar, acceso a mis compras y reporte de registros. |
| `MarketNewPurchasePage.jsx` | Alta de compra: selector de negocio existente, producto con autocompletado, precio, fecha, categoría, cantidad/unidad, nota, check-in opcional y anonimato. |
| `MarketMyPurchasesPage.jsx` | Historial propio de compras registradas, con estado visible/oculto y CTA para registrar otra. |
| `FeedPage.jsx` | Página `/feed`: feed social con posts, likes, comentarios y composer para usuarios. |
| `ProfilePage.jsx` | Perfil público `/perfil/:uid`: rango/XP, insignias, estadísticas, publicaciones y reseñas; follow y privacidad. |
| `ExplorerPage.jsx` | Página `/explorador`: rango/XP, misiones, mis lugares, lugares pendientes por confirmar y confirmación con GPS. |
| `AddPlacePage.jsx` | Alta de lugar comunitario en `/explorador/agregar`: geolocalización/check-in, datos, dirección aproximada y aviso de deduplicación. |
| `BusinessRequestPage.jsx` | Alta asistida en `/negocios/registro`: formulario del dueño con teléfono verificado, invitación opcional, prellenado y estado de la solicitud. |
| `NotFoundPage.jsx` | Página 404 con `EmptyState` y acceso al inicio. |

### `frontend/src/pages/account/`

| Archivo | Función |
|---|---|
| `MyBusinessesPage.jsx` | Panel de negocios para todo usuario logueado: lista con buscador, estado (`Publicada`/`Pausada`/`Despublicada`), CTA para crear tienda y acceso al panel. |
| `NewBusinessPage.jsx` | Wrapper de autoservicio sobre `BusinessCreateForm`: crea la tienda publicada y redirige a cargar productos. |
| `SecurityPage.jsx` | Página `/cuenta/seguridad` con el componente compartido `SecuritySettings`. |

### `frontend/src/pages/admin/`

| Archivo | Función |
|---|---|
| `AdminLayout.jsx` | Layout del panel de negocio: abre en Pedidos (`/admin/:businessId/pedidos`), selector de negocio, pestañas en carrusel de 3 con flechas (Pedidos, Solicitudes, Mensajes, Productos, Menú, Tienda, Horarios, Ubicación), puntos rojos de venta directa/solicitudes/mensajes pendientes, banner de estado de publicación y guardia de roles con `Outlet`. |
| `LocationPage.jsx` | Ubicación del negocio: dirección y pin en el mapa; el pin inicia bloqueado y se edita con “Editar pin” → “Listo”. Los cambios se aplican con `ApplyChangesBar`. |
| `OrdersPage.jsx` | Lista de pedidos del negocio con filtros, chat por pedido, marcado de "no surtido" y avance de pedidos pickup (`Aceptar → Listo → Entregado`), domicilio propio (`Aceptar → En camino → Entregado`) y venta directa legacy (`Aceptar → En camino → Entregado`). |
| `RequestsPage.jsx` | Bandeja de solicitudes de pedido libre del negocio: filtros por estado, mensaje del cliente, WhatsApp, chat, nota interna y acciones Atendida/Cancelada/Reabrir. |
| `MessagesPage.jsx` | Bandeja central del negocio en `/admin/:businessId/mensajes`: hilos filtrados por negocio, cliente, folio, último mensaje y no leídos. |
| `ProductsPage.jsx` | CRUD de productos: búsqueda, filtro por categoría, stock, selección múltiple, agotar/disponer, borrado, descarga de imagen, importar/exportar CSV, importar con IA, modo Reordenar con flechas en una columna y botón Copiar lista. Tocar una tarjeta abre el formulario completo (`ProductForm`); no hay edición rápida ni botón lápiz. Los productos sin imagen se muestran sin bloque de foto ("sin imagen" no existe); la tarjeta y la lista de reordenar quedan con nombre, categoría, stock y precio. El alta se hace con el botón primario `+` al inicio de la fila del buscador; no hay botón flotante inferior. |
| `SchedulePage.jsx` | Horario del negocio: editor de rangos y zona horaria, con `ApplyChangesBar` cuando hay cambios. |
| `StorePage.jsx` | Tienda del negocio: toggle "Tienda activa", catálogo con/sin imágenes, marca, URL/slug, tiempo de entrega, selector de modo de venta (`pickup`, `delivery`, `both`, `menu_only`), costo de envío, pedido mínimo y notas de entrega, bloque "Comparte tu tienda" (enlace, WhatsApp, QR y snippet) y `ApplyChangesBar`. |
| `MenuPage.jsx` | Menú del negocio: subida múltiple de imágenes (hasta 20), miniaturas, orden con flechas, descarga y eliminación por página. |

### `frontend/src/pages/driver/` (legacy, no montado en la app actual)

| Archivo | Función |
|---|---|
| `ActivePage.jsx` | Entregas activas agrupadas por negocio: card Comercio y Domicilio con botón Mapa, productos con imagen y subtotal en tienda, total a cobrar destacado, ganancia desglosada, recolección en bloque, flujo progresivo, modal de ganancia al entregar, rechazo con confirmación y reporte de fraude. |
| `RequestsPage.jsx` | Solicitudes directas del repartidor: toggle de disponibilidad, cuenta regresiva, distancias, ganancia, aceptar/declinar y estado vacío. |
| `DriverHeader.jsx` | Header compacto: estrella + nivel y botón circular `Power` verde/rojo para disponibilidad; sin etiquetas. |
| `DriverLayout.jsx` | Layout del panel repartidor: tabs paginadas de 3 en 3 (Solicitudes con badge, Mi entrega con conteo, Devoluciones / Historial, Ubicación, Precio de envío) y redirección inicial; exporta `DriverIndex`. |
| `HistoryPage.jsx` | Historial combinado: nivel actual con insignia y progreso a siguiente nivel, reputación (promedio/cantidad) y entregas completadas. |
| `PricingPage.jsx` | Precio de envío del repartidor: metros por bloque, precio por bloque, porcentaje de riesgo y vista previa por distancia. |
| `ReturnsPage.jsx` | Devoluciones del repartidor: tareas `pending_return` pendientes de entregar en oficinas, con la ubicación de la oficina, el campo del código y estado/pago de las completadas. |
| `ZonePage.jsx` | Ubicación base del repartidor: mapa y radio de cobertura con `ApplyChangesBar`. El toggle de disponibilidad vive en Solicitudes y el precio en Precio de envío. |

### `frontend/src/pages/super/`

| Archivo | Función |
|---|---|
| `BusinessesPage.jsx` | Lista global de negocios con cards clickeables que abren `BusinessActionsModal`; nombre/logo enlazan a la página pública si está activo. Filtro `Solicitudes`, alta de negocio, confirmaciones de despublicar/eliminar y modo “Ordenar home” con flechas para el orden manual; sin acciones inline. |
| `BusinessForm.jsx` | Wrapper de alta del super admin sobre `BusinessCreateForm`; crea el negocio publicado en dos pasos, sin membresía, y regresa a `/super/negocios`. |
| `OrdersPage.jsx` | Lista global de pedidos con vista Activas por defecto, sin filtro de zona: filas resumidas tipo tabla, búsqueda server-side, filtros de negocio/fechas y paginación “Cargar más”. Muestra el canal de cumplimiento. |
| `RequestsPage.jsx` | Bandeja global de solicitudes de pedido libre: buscador, filtros por estado/negocio, paginación, tarjetas con WhatsApp, chat, nota interna y acciones de estado. |
| `BusinessRequestsPage.jsx` | Bandeja `/super/altas`: solicitudes de alta con filtros, búsqueda, detalle, botón de WhatsApp, estados y vínculo con negocio. |
| `InvitesPage.jsx` | Generador `/super/invitaciones`: crea invitaciones de negocio/explorador, copia enlace, comparte por WhatsApp y revoca. |
| `OrderDetailPage.jsx` | Detalle de pedido del super admin (`/super/ordenes/:id`): `SuperOrderCard` completo, chat del pedido y acciones aceptar, entregar y no surtido. |
| `MessagesPage.jsx` | Bandeja central del super admin en `/super/mensajes`: todos los hilos de pedidos y solicitudes con negocio, cliente, folio, último mensaje y no leídos. |
| `SuperLayout.jsx` | Layout del super admin: header/tabs en móvil y sidebar + topbar en desktop; excepción de ancho completo solo en `/super`. Incluye las tabs de Solicitudes y Mensajes con badge de no leídos. |
| `DashboardPage.jsx` | Dashboard de escritorio con KPIs, pedidos activos, negocios por publicar, solicitudes de repartidor, usuarios recientes y accesos rápidos. Incluye accesos a Rentabilidad y Ventas externas. |
| `IntelligencePage.jsx` | Inteligencia de negocio en `/super/inteligencia`: resumen (KPIs, tendencia, insights, márgenes), crecimiento (nuevos/recurrentes, recompra, cohortes), operación (productos, demanda, zonas, perdidos), ROI por negocio y valoración con supuestos. |
| `ExternalSalesPage.jsx` | Ventas externas en `/super/ventas-externas`: resumen, filtros por periodo/negocio/canal/búsqueda, tabla paginada, alta/edición manual e importación CSV con preview. |
| `OfficesPage.jsx` | CRUD de oficinas en `/super/oficinas`: formulario con mapa, teléfono, horario, activa y listado en grid. |
| `UnitsPage.jsx` | Gestión de unidades globales de venta: crear, editar step/visibilidad, eliminar y restablecer. |
| `SettingsPage.jsx` | Ajustes globales: comisión de Aytencargo, días de gracia/suspensión por mora, cupón de lealtad, reputación, envío por bloques, máximo de artículos, repartidores, timeout y configuración del modal de la home (toggle, título, texto, botón y negocio enlazado). |
| `BusinessActionsModal.jsx` | Modal de gestión de negocio: usuarios asignados, publicar/despublicar, pausar/reanudar pedidos, exención de reputación, ocultar/mostrar en el home, entrar al panel, ver página y eliminar. |
| `QrShareCard.jsx` | Modal con QR descargable y link copiable al formulario de alta de negocio (`/cuenta/negocios/nuevo?src=qr`). |
| `BusinessStatusChips.jsx` | Chips reutilizables de estado de negocio (Activo/Inactivo, Por publicar, Pausado, Sin límite, Venta directa, Oculto del home). |
| `CouponsPage.jsx` | CRUD de cupones de envío gratis (código manual, descripción, negocio opcional, expiración y activo) con conteo de canjes. |
| `SuggestionsPage.jsx` | Bandeja de solo lectura en `/super/sugerencias`: buscador, nombre o “Anónimo”, contacto enlazable, mensaje, fecha y datos de la cuenta cuando aplica. |
| `ClaimsPage.jsx` | Reclamos de perfiles en `/super/reclamos`: lista pendientes/todos, datos del solicitante, chip “Cuenta registrada” y datos de la cuenta (`user_*`), link de WhatsApp, aprobación y rechazo manual con motivo. |
| `UsersPage.jsx` | Lista simple de usuarios (nombre, teléfono, correo y chips de rol); al tocar una card abre `UserActionsModal`. Conserva buscador y filtro "Solicitudes". |

### `frontend/src/content/legal/`

| Archivo | Función |
|---|---|
| `terms.js` | Términos y Condiciones para clientes con `version`/`lastUpdated` y secciones. |
| `driverTerms.js` | Términos y Condiciones para repartidores. |
| `businessTerms.js` | Términos y Condiciones para negocios: autorización de perfil, uso de marca, comisiones, reclamo y baja. |
| `privacy.js` | Aviso de Privacidad (LFPDPPP) con `version`/`lastUpdated` y secciones. |

### `frontend/src/components/`

| Archivo | Función |
|---|---|
| `PrivateRoute.jsx` | Guardia de ruta que exige sesión y redirige a login preservando el origen. |
| `DriverTermsDialog.jsx` | (legacy, sin uso en la UI) Modal de aceptación de los Términos para Repartidores antes de enviar la solicitud. |
| `ErrorBoundary.jsx` | Captura errores de render y muestra una pantalla de recuperación con recarga. |
| `RoleRoute.jsx` | Guardia de ruta por rol (`superadmin`, `admin`, `driver`) que redirige si no está permitido. |
| `ui.jsx` | Primitivas de UI compartidas: `AuthShell` (con volver por historial), `Field`, `PasswordField` (toggle de visibilidad), `inputClass` y botones primario/secundario. |
| `address/AddressRequiredModal.jsx` | Modal que avisa que falta domicilio con pin y ofrece usar GPS (“Usar mi ubicación actual”) o abrir `AddressWizard` para captura manual. |
| `address/AddressWizard.jsx` | Modal de tres pasos para crear/editar dirección: ubicación (GPS, Places o manual), domicilio con CP/colonia y pin. Acepta coordenadas iniciales para abrir en el paso 2 y guardar en 2 toques; en el mapa el pin inicia bloqueado si ya existe y se edita con “Editar pin” → “Listo”. |
| `brand/BrandImage.jsx` | Imagen del repartidor en bicicleta (`/images/aytencargo.jpg`) para invitados, en card `rounded-ate-lg` con borde. |
| `brand/BrandPillars.jsx` | Cards "Por qué Aytencargo": todos los comercios, precio justo, reparto digno y cercanía. |
| `brand/BrandVision.jsx` | Sección de invitados con el origen emprendedor, la visión de ingresos justos para negocios y repartidores, CTA al buzón de sugerencias y enlace a `/nosotros`. |
| `suggestions/SuggestionButton.jsx` | Botón reutilizable que abre `SuggestionModal`; se usa en `BrandVision` y en `/nosotros`. |
| `suggestions/SuggestionModal.jsx` | Bottom sheet del buzón: mensaje obligatorio (2000), nombre/contacto opcionales, prellenado desde la cuenta si hay sesión y estado de agradecimiento tras enviar. |
| `market/BusinessPicker.jsx` | Buscador y selector de negocios existentes para el alta de compra en Mercado. |
| `market/MarketBusinessSummary.jsx` | Card en la página del negocio con compras registradas, última compra, número de vecinos y CTA para registrar. |
| `market/MarketPurchaseCard.jsx` | Card de compra del Mercado: usuario (o anónimo), producto, precio, negocio, fecha relativa, rango y reporte. |
| `market/ProductAutocomplete.jsx` | Autocompletado de producto basado en `product_key` de registros previos. |
| `social/BusinessSocialPanel.jsx` | Panel de comunidad en la página del negocio: rating, seguir, guardar, reseñas y publicaciones. |
| `social/PostCard.jsx` | Card de publicación con like, comentarios, borrado y enlaces a perfil/negocio. |
| `social/PostComposer.jsx` | Composer de publicaciones para usuarios y negocios. |
| `social/RatingStars.jsx` | Estrellas de calificación (lectura e interactivas). |
| `social/ReviewCard.jsx` | Card de reseña con compra verificada, útil y eliminación. |
| `social/ReviewForm.jsx` | Formulario de reseña con estrellas y texto. |
| `social/ShareButton.jsx` | Compartir con Web Share API, copiar enlace y WhatsApp para negocios, posts y perfiles. |
| `brand/BrandPromise.jsx` | Banda con la promesa de marca. |
| `brand/BrandFooter.jsx` | Footer del home: logo, nombre y origen. |
| `home/HomeHero.jsx` | Hero del home: copy de marca para invitados o saludo para logueados; oculta “¿Qué se te antoja hoy?” cuando hay pedidos activos. Incluye chips e imagen de marca para invitados al final. |
| `home/NearbyBusinesses.jsx` | Previsualización del mapa con pines de logos, `SelectedBusinessCard` para el negocio elegido, botón circular de ubicación superpuesto y carrusel horizontal “Cerca de ti” con banner, estado/distancia; encuadra 500 m alrededor de la ubicación efectiva. Fallback a grid de logos. |
| `home/BusinessRequestNotice.jsx` | Card debajo de “Cerca de ti”: “¿No encuentras el negocio del que quieres ordenar?” con la reassurance de cobertura y CTA “Escríbenos por WhatsApp” (solo si `VITE_SUPPORT_WHATSAPP` está configurado). |
| `home/BrandSteps.jsx` | Bloque “¿Cómo funciona?” en 3 pasos para invitados. |
| `cart/CartItemRow.jsx` | Fila de ítem del carrito: imagen (solo si el producto la tiene), precio, `QuantityEditor`, nota y eliminar. |
| `cart/OrderConfirmationModal.jsx` | Modal post-pedido con número, resumen y accesos a "mis pedidos" o seguir comprando. |
| `cart/ReputationLimitModal.jsx` | (legacy, sin uso) Modal de límite de reputación: estrellas del nivel (0–5), nivel, mensaje para subir de nivel y límite actual. |
| `driver/FraudReportModal.jsx` | Modal para reportar un pedido fraudulento: contacto WhatsApp, descripción, hasta 5 capturas de evidencia y la ubicación de la oficina de Aytencargo. |
| `driver/DriverOrderCard.jsx` | Card completo de la entrega: `DriverBusinessCard`, domicilio con Mapa, contacto, productos, subtotal, total a cobrar y ganancia. Se usa dentro del bottom sheet. |
| `driver/DriverLevelBadge.jsx` | Insignia de nivel con icono, color y nombre del rango. |
| `driver/DriverRatingSummary.jsx` | Promedio de reputación y cantidad de calificaciones; muestra “Nuevo” sin calificaciones. |
| `orders/DriverRatingCard.jsx` | Calificación del cliente al repartidor: 1–5 estrellas, comentario y estado ya calificado. |
| `driver/DriverDeliverySummaryCard.jsx` | Tarjeta compacta de entrega activa que abre el detalle en bottom sheet. |
| `driver/DriverDeliverySheet.jsx` | Bottom sheet de detalle con `DriverOrderCard` y acciones por estado (tienda, en camino, llegada, código, fraude, rechazo). |
| `driver/DeliveryEarningsModal.jsx` | Modal posterior a la entrega con la ganancia obtenida y el desglose envío + comisión. |
| `hours/HoursEditor.jsx` | Editor de horarios: zona horaria, rangos apertura/cierre y asignación de horario por día. |
| `layout/AppHeader.jsx` | Header global: atrás por historial/logo, título, slot de acciones y botón hamburguesa. |
| `layout/AppDrawer.jsx` | Drawer lateral derecho con navegación esencial por rol, sesión y soporte; `Mis negocios` visible para todo usuario logueado y enlace a `Nosotros`. |
| `layout/OfflineBanner.jsx` | Aviso fijo cuando el navegador pierde conexión. |
| `layout/ClientLayout.jsx` | Shell de las vistas cliente (`AppHeader` + `Outlet`) con metadata de header por ruta (título y si muestra atrás). |
| `layout/HeaderAction.jsx` | Portal al slot del header para que una página aporte sus acciones. |
| `layout/Logo.jsx` | Logo de marca (`fillogo.svg` en color de tema, sin caja) reutilizado en header, auth, home y drawer. |
| `location/GeoPermissionHelp.jsx` | Bloque de ayuda con los pasos de Ajustes para activar la ubicación, según la plataforma detectada (`ios`/`android`/`other`). |
| `location/LocationPromptModal.jsx` | Bottom-sheet con 3 opciones de ubicación (GPS, punto en el mapa o Estadio Jalisco por defecto) y paso de mapa con pin central; muestra `GeoPermissionHelp` si el permiso está bloqueado (`code 1`). |
| `orders/ModifyOrderModal.jsx` | Modal para modificar un pedido pendiente: cantidades, notas y dirección, recalculando total. |
| `orders/OrderCard.jsx` | Tarjeta reutilizable de pedido: número, estado, ítems, totales y extras configurables (`showBusiness`, `showDriver`, `showAddress`, `showDeliveryCode`, `showProgress`, `highlight`). Con `highlight` aplica el borde animado; con `showDriver` muestra nombre + teléfono del repartidor (llamar/WhatsApp) mientras está en curso. |
| `orders/OrderRequestCard.jsx` | Tarjeta de solicitud de pedido libre: folio, negocio/cliente, mensaje, estado, WhatsApp, chat, nota interna y acciones Atendida/Cancelada/Reabrir. Se usa en cliente, admin y super admin. |
| `chat/ChatButton.jsx` | Botón compacto de chat con icono y badge de no leídos para tarjetas/detalles de pedidos y solicitudes. |
| `chat/ChatThreadModal.jsx` | Modal de conversación: resuelve/abre el hilo, burbujas por rol, marcar leído, envío de texto y modo lectura si el pedido/solicitud está cerrado. |
| `chat/ChatInbox.jsx` | Bandeja de hilos con búsqueda visual por rol: negocio/cliente, folio, último mensaje, fecha, estado cerrado y contador de no leídos. |
| `orders/SuperOrderCard.jsx` | Card de pedido para super admin: cliente (nombre, teléfono, email, reputación, dirección y mapa), repartidor (nombre, contacto, nivel y estado), comercio con mapa, productos, totales y acciones. |
| `orders/OrderProgress.jsx` | Checkpoint reutilizable: stepper de 5 pasos (realizado, aceptado, en la tienda, en camino, en la puerta) con avance a medio camino en el conector y la nota del estado. |
| `orders/OrderStatusBadge.jsx` | Badge de color/etiqueta según estado del pedido; exporta `statusLabel`. |
| `orders/OrderTrackingCard.jsx` | Card compacto de seguimiento en la home: `OrderProgress` + código de entrega arriba a la derecha y breathing en el borde mientras está en curso; todo el card enlaza al detalle. |
| `orders/UnfulfilledModal.jsx` | Modal para marcar un pedido como no surtido capturando un motivo opcional. |
| `products/AiImportModal.jsx` | Importación con IA: escanear foto/pegar lista, revisar productos detectados y guardarlos. |
| `products/CategoryManagerModal.jsx` | CRUD de categorías del negocio (crear, renombrar, eliminar). |
| `products/ProductForm.jsx` | Formulario modal de producto: imagen (con descarga de la imagen guardada), nombre, precio, unidad, categoría, stock y editor de variantes/opciones. Usa una barra sticky con **Aplicar cambios/Cancelar** que en edición aparece solo al modificar y en creación siempre; Cancelar revierte en edición y cierra en creación. |
| `products/GroupingFormModal.jsx` | CRUD de agrupadores del negocio (nombre, imagen, conteo de productos y acceso a la asignación de productos). |
| `products/GroupingProductsModal.jsx` | Selector modal de productos existentes para asignar/quitar de un agrupador; la miniatura solo se muestra si el producto tiene imagen. |
| `storefront/BusinessCard.jsx` | Tarjeta de negocio para el directorio: banner, logo, estado abierto/cerrado y distancia. |
| `storefront/BusinessHours.jsx` | Horario del negocio en modo lectura, dos exports: chip de hoy (solo hora + chevron) que va junto al tag de estado; y `BusinessHoursWeek`, card full-width con la semana (Lunes → Domingo, marca el día actual). Se oculta sin horario configurado. |
| `storefront/BusinessLogoGrid.jsx` | Grid de logos de negocios en contenedores circulares con celda final "Ver más" → `/negocios`; se usa como fallback del mapa sin API key. |
| `storefront/BusinessMap.jsx` | Mapa Google con pines de negocios (logo circular sin badge si `logoPins`, 48–64 px, círculo verde/gris como fallback), ubicación del usuario, selección por tamaño, `fitPins`, `focusRadiusKm` (zoom calculado según el tamaño del contenedor) y modo `preview` con gesto cooperativo; fallback si falta API key. |
| `storefront/SelectedBusinessCard.jsx` | Tarjeta compartida del negocio seleccionado en el mapa: logo circular, nombre/estado, sombra suave y CTA pastilla “Ver negocio”. Se usa en el home y en `/mapa`. |
| `storefront/BusinessMenuModal.jsx` | Bottom-sheet del menú del negocio: páginas en orden, contador y botón de descarga individual por página con `downloadImage`. |
| `storefront/ClaimBusinessModal.jsx` | Reclamo de perfil: con sesión muestra una confirmación sin campos con los datos de la cuenta y envía la solicitud; sin sesión conserva el formulario (nombre, WhatsApp, correo, relación, mensaje y aceptación de términos). Ambos flujos terminan en el aviso de contacto por WhatsApp. |
| `storefront/CatalogRequestNotice.jsx` | Card “¿Qué vas a llevar?”: formulario de texto libre para usuarios logueados, aviso de inicio de sesión para invitados y nota de confirmación por WhatsApp. El CTA “Pedir por WhatsApp” vive en `BusinessPage`, centrado arriba de la card y después del catálogo. |
| `storefront/OrderRequestForm.jsx` | Formulario de solicitud de pedido libre: textarea (máx. 1000), contador, validación y envío autenticado. |
| `storefront/OrderRequestConfirmationModal.jsx` | Modal posterior al envío: folio, aviso de respuesta por WhatsApp desde el número oficial y accesos a Mis solicitudes o seguir explorando. |
| `storefront/ProductCard.jsx` | Card de producto del catálogo en grid (2 columnas): con `showImage` **y** foto muestra la imagen `aspect-square` protagonista, destacado, overlay "Agotado" y botón de carrito junto al precio; sin `showImage` o sin foto muestra solo nombre en serif display, precio, destacado, estado agotado y botón de carrito. Ambos abren el `ProductSheet` y se deshabilitan si está agotado o la tienda está pausada (`paused`). |
| `storefront/ProductSheet.jsx` | Bottom-sheet de producto: selector de opciones/variantes, cantidad, nota y agregar al carrito con `variant_label`. Sin imagen no se renderiza el bloque de foto; el botón de cerrar se mantiene visible. |
| `storefront/GroupingPicker.jsx` | Modal "Elige una presentación" con los productos de un agrupador; la miniatura solo se muestra si el producto tiene imagen. |
| `storefront/ProductStack.jsx` | Pila de la home: encabezado del negocio + fila de hasta 5 productos y tarjeta "Ver más"; la imagen solo se muestra si el producto la tiene y al tocar un producto agrega 1 al carrito. |
| `storefront/ProductSearchModal.jsx` | Modal de búsqueda de negocios y productos: input con debounce y una sola lista con los negocios primero (coincidencia por nombre, descripción o categoría; tocar navega a `/{slug}` y cierra el modal) y después los productos de distintos negocios (al tocar agrega 1 al carrito). Oculta el recuadro de imagen cuando el producto no tiene foto o el negocio tiene el catálogo sin imágenes. |
| `security/SecuritySettings.jsx` | Pantalla de seguridad: cambio de contraseña, TOTP (QR, clave manual, verificación) y código por email. |
| `security/CodePromptModal.jsx` | Modal que solicita un código de 6 dígitos para desactivar un factor. |
| `security/ChangePasswordModal.jsx` | Modal de cambio de contraseña con contraseña actual, nueva y confirmación. |
| `super/SuperSidebar.jsx` | Sidebar de escritorio del super admin con navegación por grupos (incluye Solicitudes), volver al sitio y cerrar sesión. |
| `driver/OfficeInfo.jsx` | Muestra la oficina más cercana a la base del repartidor y despliega las demás oficinas activas. |
| `super/SuperKeyGate.jsx` | Puerta de `/super`: pide y valida `X-Super-Key` antes de renderizar el panel y reacciona si la clave deja de ser válida. |
| `super/UserActionsModal.jsx` | Bottom-sheet con las acciones de un usuario: asignar/quitar negocio, hacer/activar repartidor, nivel, descartar solicitud, WhatsApp, bloquear/desbloquear, restablecer segundo factor y eliminar. |
| `super/UserRoleChips.jsx` | Chips de rol reutilizables (Super admin, Admin de negocio, Repartidor, Solicitante, Suspendido y Cliente). |
| `super/PeriodFilter.jsx` | Filtro de periodo compartido (7/30/90 días, 12 meses, todo y rango personalizado) para inteligencia y ventas externas. |
| `super/KpiCard.jsx` | Card de KPI reutilizable con icono, valor, ayuda y variación porcentual. |
| `super/TrendChart.jsx` | Gráfica de barras SVG/CSS de ventas app vs externas por bucket, sin dependencias nuevas. |
| `super/InsightCard.jsx` | Card de insight con severidad, detalle y enlace de acción. |
| `super/ExternalSaleFormModal.jsx` | Modal de alta/edición de venta externa con negocio opcional, canal, monto, costo, cliente y margen calculado. |
| `super/CsvImportModal.jsx` | Importación CSV de ventas externas: plantilla, preview con filas válidas/erróneas y confirmación. |

### `frontend/src/contexts/`

| Archivo | Función |
|---|---|
| `AuthContext.jsx` | Sesión: carga `/me`, guarda token/usuario, expone login/logout, roles y flags derivados. Al cerrar sesión limpia token, cache de TanStack Query, carrito y ubicación (también en auto-logout por 401). |
| `CartContext.jsx` | Carrito persistido en localStorage: agregar/reemplazar, cantidades, notas, `variant_label` y líneas con clave `product_id::variant_label`; totales por negocio (guarda `reputation_exempt`). Escucha `ecd:session-reset` para vaciarse al cerrar sesión. |
| `CheckoutDraftContext.jsx` | Borrador del flujo de compra persistido en `sessionStorage`: dirección, modalidad, modo de repartidor (específico/auto) y snapshot del repartidor. Se resetea al vaciar el carrito, cambiar de negocio, crear el pedido o cerrar sesión. |
| `LocationContext.jsx` | Ubicación del cliente compartida (provider): persistida en localStorage (`ecd_location`, con `source`), helpers `request`/`prompt`/`getCurrentPosition`/`clear` y render del `LocationPromptModal`. Se resetea con `ecd:session-reset`. |
| `MobileMenuContext.jsx` | Estado abierto/cerrado del drawer lateral (`openMenu`/`closeMenu`/`isOpen`). |
| `HeaderTitleContext.jsx` | Título dinámico del header para rutas que dependen de datos (p. ej. nombre del negocio). |
| `ToastContext.jsx` | Notificaciones toast con `push`, auto-cierre y render accesible (`role="status"`/`alert`, `aria-live`, cierre manual) por tipo info/error/success. |

### `frontend/src/hooks/`

| Archivo | Función |
|---|---|
| `useAddressGate.js` | Consulta direcciones y expone `requireAddress`/gate para exigir dirección activa antes de una acción. |
| `useBack.js` | Acción de volver compartida: regresa a la página anterior del historial (`navigate(-1)`) o al fallback contextual (`useBack("/ruta")`, default `/`) si no hay historial previo dentro de la app. |
| `useEffectiveLocation.js` | Ubicación efectiva del cliente: dirección activa de la cuenta (con coordenadas) > `localStorage`; expone `isLoading` de auth/direcciones. |
| `useOrderEvents.js` | Conexión SSE a `/events` que invalida queries de pedidos, solicitudes (`order-requests`), repartidor y chat (`chat_message` invalida `["chat"]`); dispara callbacks por evento (`business_request` incluido). |
| `useChatUnread.js` | Consulta `GET /chat/unread` con `scope`/`businessId`, refresco de respaldo cada 30s y mapas de no leídos por pedido y solicitud. |
| `useHighlightOrder.js` | Lee `?order=` y hace scroll + resaltado temporal de la tarjeta del pedido en las listas de admin/super. |
| `useAddProductToCart.js` | Agrega 1 producto al carrito (home/buscador) sin bloquear por horario; bloquea si el negocio está pausado (`orders_paused`) y avisa con toast si está cerrado; navega al negocio. |
| `useModalA11y.js` | Accesibilidad compartida de modales: `Escape`, focus trap, bloqueo de scroll con pila de modales, foco inicial y retorno de foco. |
| `usePageMeta.js` | Título, description, canonical, Open Graph y Twitter Card por ruta. |

### `frontend/src/services/`

| Archivo | Función |
|---|---|
| `addressService.js` | API de direcciones de perfil (`/profile/addresses`) más lookup CP y geocodificación. |
| `adminAiService.js` | API admin del asistente IA (status, parse, extract-text). |
| `adminService.js` | API admin del negocio: listado (`mine=1` disponible), ajustes, solicitud de activación, cancelación de solicitud, unidades y subida de logo/banner. |
| `apiClient.js` | Cliente fetch con token Bearer, JSON, `ApiError` y `tokenStore` para localStorage; adjunta `X-Super-Key` en mutaciones `/_super` y limpia la clave ante 403 de clave inválida. |
| `businessService.js` | API super de negocios (`/_super/businesses`), alta propia (`POST /businesses`), uploads de imagen y endpoints públicos; `uploadBusinessImages` comparte la subida de logo/banner entre ambas altas. |
| `categoryService.js` | API admin de categorías de productos de un negocio. |
| `marketService.js` | API del Mercado: categorías, feed, historial propio, alta de compra, reportes, búsqueda de negocios, estadísticas por negocio y autocompletado. |
| `businessRequestService.js` | API de altas e invitaciones: solicitud propia, invitaciones públicas y bandeja/gestión del super admin. |
| `placeService.js` | API de lugares y explorador: mis lugares, pendientes cercanos, alta, confirmación, detalle, perfil y rangos. |
| `socialService.js` | API social: feed, posts, likes, comentarios, reseñas, follows, guardados, listas, perfiles y reportes. |
| `driverService.js` | API de repartidor: perfil, solicitudes, disponibles (compatibilidad), activo/historial, disponibilidad, zona/precio, acciones, recolección en bloque (`atStoreBatch`) y `requestDriver`. |
| `orderService.js` | API de pedidos (cotización, crear, míos, modificar, cancelar), flujos super/admin, conteo de venta directa pendiente y cálculo de envío. |
| `orderRequestService.js` | API de solicitudes de pedido libre: crear, mis solicitudes, bandeja y conteo del negocio, bandeja/filtros del super admin y cambio de estado. |
| `chatService.js` | API de chat interno: resolver hilo, mensajes, enviar, marcar leído, bandeja y no leídos con `scope`/`business_id`. |
| `productService.js` | API admin de productos: CRUD, bulk, importación/exportación CSV, soporte de imagen y opciones. |
| `groupingService.js` | API admin de agrupadores por negocio (CRUD, imagen y asignación de productos). |
| `session.js` | Reset de sesión: `resetSession()` borra carrito/ubicación de localStorage y emite `ecd:session-reset` para que los contexts reinicien su estado. |
| `offices.js` | Calcula la oficina más cercana a partir de la base del repartidor usando Haversine. |
| `driverLevel.js` | Tope de nivel del repartidor (150), rangos e insignias (Bronce, Plata, Oro, Platino, Leyenda). |
| `storefrontService.js` | API pública del storefront: config, modal de la home (`lateNightModal`), directorio, destacados, stacks de productos, búsqueda de productos, pines de mapa y negocio por slug. |
| `securityService.js` | API self-service de seguridad: estado combinado, cambio de contraseña, TOTP y activación/desactivación de email OTP. |
| `superDashboardService.js` | API del dashboard super admin (`GET /_super/dashboard`). |
| `superAnalyticsService.js` | API de inteligencia de negocio (`/_super/analytics/*`) y ventas externas (`/_super/external-sales`, CRUD e importación CSV con preview). |
| `superOfficeService.js` | API super de oficinas (`/_super/offices`): listar, crear, editar y eliminar. |
| `superUserService.js` | API super de usuarios/roles, reset de segundo factor, descarte de solicitudes de repartidor y eliminación definitiva de usuarios. |
| `superKeyStore.js` | Persistencia en localStorage de la clave del panel (`ecd_super_key`) y evento `ecd:super-key-invalid` para volver a pedirla. |
| `superSettingsService.js` | API super de settings globales (`/_super/settings`): leer y actualizar la comisión de Aytencargo y su política de mora. |
| `couponService.js` | API cliente de cupones: mis créditos (`/coupons/mine`) y canje (`/coupons/redeem`). |
| `suggestionService.js` | API del buzón: enviar (`POST /suggestions`) y listar en super admin (`GET /_super/suggestions?q=`). |
| `superCouponService.js` | API super de cupones (`/_super/coupons`): listar, crear, actualizar y eliminar. |
| `unitService.js` | API super de unidades de venta: listar, crear, editar, eliminar y restablecer. |
| `upload.js` | Helpers `uploadFile`/`uploadFiles` (multipart con token), `downloadImage` (blob con nombre legible) y `downloadFile` (endpoint autenticado) para archivos. |

### `frontend/src/shared/`

| Archivo | Función |
|---|---|
| `AddressFields.jsx` | Campos de dirección reutilizables con búsqueda de CP, selector de colonia y variantes. |
| `AddressSearch.jsx` | Autocompletado de calle/número con Google Places (New) restringido a Jalisco y parseo a campos de dirección. |
| `BusinessCreateForm.jsx` | Formulario de alta en dos pasos compartido por super admin y autoservicio: paso 1 nombre, slug y categoría; paso 2 domicilio completo y pin en el mapa. Con `requireTerms` exige aceptar los Términos para Negocios y envía `terms_accepted` + `terms_version`; marca, horario, envíos y descripción se configuran después. El pin inicia bloqueado y se edita con “Editar pin” → “Listo”. |
| `MapSection.jsx` | Mapa con pin central, geocodificación de la dirección y botones (geolocalización, buscar dirección); props `onPinChange`, `geocodeSetsValues`, `readOnly`, `pinLocked`, `pinEditing`, `onEditPin` y `onDoneEditPin`. Al bloquearse ignora gestos/zoom y muestra “Editar pin”; en edición muestra “Listo”. |

### `frontend/src/ui/`

| Archivo | Función |
|---|---|
| `ApplyChangesBar.jsx` | CTA flotante “Aplicar cambios” para formularios de página: visible solo con cambios, con estado de guardado y safe area. |
| `ConfirmDialog.jsx` | Diálogo modal de confirmación con variante destructiva; usa `Dialog`. |
| `Dialog.jsx` | Primitivo de modal/diálogo o sheet (variantes `center`, `sheet`, `spotlight`) con `useModalA11y`. |
| `EmptyState.jsx` | Estado vacío compartido: icono, título, descripción y acción opcional. |
| `ErrorState.jsx` | Estado de error compartido con icono, mensaje y botón de reintento opcional. |
| `Sheet.jsx` | Atajo de `Dialog` para bottom sheets. |
| `Skeleton.jsx` | Bloque de carga con `animate-skeleton-pulse`. |
| `QuantityEditor.jsx` | Control de cantidad con +/- y entrada manual que respeta step y decimales de la unidad. |
| `ReputationStars.jsx` | Estrellas de reputación (ranuras + relleno) y helper `levelName`; reutilizado por el carrito, Mi cuenta y el panel del repartidor. |
| `TextField.jsx` | Input/textarea con label, error accesible y variantes `sm`/`md`; exporta `getInputClasses`. |
| `Toggle.jsx` | Switch accesible tipo `role="switch"` para estados on/off. |

### `frontend/src/test/`

| Archivo | Función |
|---|---|
| `setup.js` | Importa `@testing-library/jest-dom/vitest` para los matchers de accesibilidad/DOM en Vitest. |

### `frontend/src/utils/`

| Archivo | Función |
|---|---|
| `addressFields.js` | Campos de dirección de cliente (`ADDRESS_FIELDS`, incluye número interior y notas) y variante para negocios (`BUSINESS_ADDRESS_FIELDS`). |
| `icons.js` | Escala única de tamaños de íconos (`ICON`: xs 12 … display 32). |
| `authRedirect.js` | `readFrom(location, fallback)` para conservar el origen seguro (`state.from` o `?next=`) entre login, registro y guards. |
| `businessCategories.js` | Lista fija de categorías (giro) de negocio (`BUSINESS_CATEGORIES`) y helper `categoryLabel`. |
| `days.js` | Constantes de días, zonas horarias y estado vacío de horarios (`EMPTY_HOURS`). |
| `distance.js` | Cálculo de distancia entre coordenadas con fórmula de Haversine. |
| `geocoding.js` | Geocodificación con Google Maps API y extracción de componentes de dirección. |
| `geoHelp.js` | Detección de plataforma (`detectGeoPlatform`) y pasos de Ajustes para activar la ubicación (`geoPermissionHelp`) por `ios`/`android`/`other`. |
| `hours.js` | Horarios en modo lectura: `WEEK_DAYS` (Lunes→Domingo), `todayDayKey(timezone)` (día actual con `Intl`), `daySchedule(hours, dayKey)` y `scheduleLabel(schedule)` (rango o "Cerrado"). |
| `market.js` | Categorías del Mercado, etiquetas de rango, fechas relativas, fecha de hoy para inputs y formato de conteos. |
| `messages.js` | Mensajes compartidos de UI (`OUT_OF_RANGE_MESSAGE`, `BUSINESS_WITHOUT_LOCATION_MESSAGE`, `ADDRESS_REQUIRED_NOTICE`, `ADDRESS_REQUIRED_GUEST_NOTICE`, `BUSINESS_PAUSED_MESSAGE`). |
| `orders.js` | Estados de pedido activos (`ACTIVE_ORDER_STATUSES`) y helper `isActiveOrder`, compartidos por home y carrito. |
| `pricing.js` | Helpers de UI de precios: `isDriverRiskMode`, `showsServiceLine` (muestra la comisión de Aytencargo cuando es > 0), `isOrderServiceMode` y `getDeliveryBreakdown`. |
| `postalCode.js` | Consulta de códigos postales en API externa y normalización de colonias/municipio. |
| `slug.js` | `slugify` compartido para nombre/URL de negocio (formularios de alta y edición de URL). |
| `units.js` | Unidades fallback, búsqueda de unidad, formateo de precios MXN y precio con unidad. |

---

## Documentación (`docs/`)

| Archivo | Función |
|---|---|
| `AGENTS.md` (raíz) | Guía de trabajo para agentes: reglas universales + índice de documentación. |
| `docs/file-inventory.md` | Este documento: inventario funcional de archivos. |
| `docs/commands.md` | Comandos de desarrollo, tests, Docker, super admin y CI. |
| `docs/rules/backend-rules.md` | Reglas de backend (ESM, cluster, migraciones, auth, errores, env vars). |
| `docs/rules/design-rules.md` | Reglas de diseño UI (tokens `ate-*`, principios, guards/routing). |
| `docs/guides/quick-start.md` | Puesta en marcha local desde cero. |
| `docs/plans/` | Historial de planes (`pending/`, `in_progress/`, `done/`, `deprecated/`). |
