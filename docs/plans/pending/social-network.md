# Plan: Aytencargo — red social de negocios locales

> **Estado:** Completado — branch `feat/social-network`. Fases 0-9 cerradas, incluida la limpieza destructiva de tablas y código legacy.
>
> **Origen:** este plan reemplaza el enfoque de marketplace de delivery con repartidores por una
> red social de descubrimiento y pedidos gestionados por cada negocio.

## Estado de implementación

| Bloque | Commit / estado |
|---|---|
| Fase 1 (modelo social, exploradores, base de Mercado) | `7e18e3f` |
| Mercado v1 (bitácora de compras) | `7e18e3f` |
| Fase 2 (pedidos sin repartidores, modos de venta) | `e0b4b18` |
| Fases 4-6 (API/UI social, pines y gamificación) | `07af0d3` |
| Fases 7-8 (altas por WhatsApp, invitaciones, SEO) | `af0e372` |
| Fase 9 (pruebas y documentación) | `8568ec6` |
| Fase 3 destructiva (drop de tablas/código legacy) | `4e64086` |
| Extras Fase 6 (moderación/fusión, listas curadas UI, clustering) | Pendientes |

## 1. Contexto

Aytencargo nació como plataforma de delivery multi-negocio con repartidores, comisión por pedido
y reputación por niveles. El nuevo enfoque es distinto:

- Cualquier negocio se registra y publica su perfil **gratis y al instante**.
- Los clientes descubren negocios, los recomiendan y comparten reseñas.
- Cada negocio decide cómo vender: **pickup**, **domicilio propio**, **ambos** o **solo menú**.
- **No hay red de repartidores de Aytencargo.** El negocio se encarga de entregar.
- **No hay pagos en línea ni comisión en esta etapa.** El cobro y la entrega son responsabilidad
  del negocio.
- La capa social (feed, reseñas, listas, pines de comunidad) y la **gamificación por rangos** son
  el motor de crecimiento.

La marca sigue siendo **Aytencargo**. El repositorio y los nombres técnicos internos no se renombran.

## 2. Decisiones

| # | Punto | Decisión |
|---|---|---|
| D1 | Marca | Se conserva **Aytencargo** y su identidad actual |
| D2 | Alta de negocios | Autoservicio, publicación inmediata (ya implementado en `tiendas-autoservicio`) |
| D3 | Modos de venta | `pickup`, `delivery` (propio), `both`, `menu_only`; configurables por negocio |
| D4 | Envío | El negocio define su costo de envío; la plataforma no calcula ni cobra envío |
| D5 | Repartidores | Se **elimina por completo** el módulo (rutas, páginas, servicios, tablas, columnas) |
| D6 | Comisión | Se **elimina por completo** el motor de comisión y la comisión de plataforma |
| D7 | Pagos | Solo efectivo/transferencia acordados con el negocio; sin pagos en línea en esta etapa |
| D8 | Reputación | Se reemplaza por **reseñas públicas**; se retiran niveles, saldos y fraude |
| D9 | Reseñas | Abiertas con cuenta; las compras completadas se marcan como **compra verificada** |
| D10 | Contenido social | Mixto: usuarios reseñan/recomiendan; negocios publican novedades y promociones |
| D11 | Mensajería | Chat por pedido/solicitud (existente) + comentarios públicos; **sin DMs sociales** |
| D12 | Lugares no registrados | Perfiles de comunidad creados por usuarios; **no se publican hasta tener 3 confirmaciones** |
| D13 | Pines en mapa | Un perfil canónico por celda geográfica; clustering; sin pines duplicados |
| D14 | Gamificación | Rangos de explorador y XP por **contribución**, nunca por pedidos |
| D15 | Alta de negocio | Solo usuarios con **teléfono verificado**; sin documentos; formulario → contacto por WhatsApp |
| D16 | Moderación | Reportes, ocultamiento, fusión de duplicados y ban masivo por super admin |
| D17 | Suspensión | Se conserva la suspensión manual por términos; no la reputación automática |
| D18 | Cobertura | Sin zonas ni cobertura obligatoria; el negocio declara su ubicación |
| D19 | Pedidos históricos | Se conservan legibles; no se recalculan montos |
| D20 | Límite de creación | **1 lugar nuevo por cuenta por día**; super admin sin límite |

## 3. Modelo de datos

### 3.1 Cambios en `users`

| Columna | Tipo | Uso |
|---|---|---|
| `explorer_xp` | `INTEGER` default `0` | XP acumulado del explorador |
| `explorer_rank` | `VARCHAR(20)` default `'novato'` | Rango actual derivado del XP |
| `trust_score` | `INTEGER` default `50` | Confianza de la cuenta (0–100) |
| `strikes` | `INTEGER` default `0` | Reportes válidos acumulados |
| `avatar` | `VARCHAR` | Avatar del personaje |
| `bio` | `TEXT` | Bio pública |
| `neighborhood` | `VARCHAR(80)` | Colonia del perfil |
| `public_profile` | `BOOLEAN` default `true` | Perfil visible |

`phone_verified` ya existe y se usa como candado del formulario de dueño.

### 3.2 Cambios en `businesses`

| Columna | Tipo | Uso |
|---|---|---|
| `profile_status` | `VARCHAR(24)` default `'active'` | `pending_confirmation`, `community`, `active`, `hidden`, `rejected` |
| `created_by` | `VARCHAR` FK `users(uid)` | Quién creó un perfil de comunidad |
| `source` | `VARCHAR(20)` | `community`, `owner`, `invite`, `admin` |
| `verified` | `BOOLEAN` default `false` | Negocio verificado por el dueño o el super admin |
| `verified_at` / `verified_by` | `TIMESTAMPTZ` / `VARCHAR` | Auditoría de verificación |
| `latitude` / `longitude` | `NUMERIC(9,6)` | Geolocalización indexable |
| `geohash` | `VARCHAR(12)` | Celda geográfica para deduplicación |
| `place_key` | `VARCHAR` único | Nombre normalizado + coordenada redondeada |
| `neighborhood` | `VARCHAR(80)` | Colonia/barrio para descubrimiento |
| `fulfillment_mode` | `VARCHAR(20)` default `'pickup'` | `pickup`, `delivery`, `both`, `menu_only` |
| `delivery_fee` | `NUMERIC(10,2)` default `0` | Envío definido por el negocio |
| `delivery_min_order` | `NUMERIC(10,2)` default `0` | Pedido mínimo para domicilio |
| `delivery_notes` | `TEXT` | Instrucciones del negocio |
| `address_public` | `BOOLEAN` default `true` | Si es `false`, se muestra ubicación aproximada |
| `rating_avg` | `NUMERIC(3,2)` | Agregado de reseñas |
| `rating_count` | `INTEGER` default `0` | Reseñas publicadas |
| `recommendations_count` | `INTEGER` default `0` | Recomendaciones de la comunidad |
| `confirmed_at` | `TIMESTAMPTZ` | Cuándo alcanzó las confirmaciones necesarias |

Notas:

- `latitude`/`longitude` se backfillean desde `address->>'latitude'` y `address->>'longitude'`.
- Se conserva `address JSONB`; las consultas nuevas usan las columnas.
- `active` se mantiene por compatibilidad; la fuente de verdad nueva es `profile_status`.

### 3.3 Tablas nuevas

| Tabla | Columnas principales | Propósito |
|---|---|---|
| `reviews` | `id`, `business_id`, `user_id`, `rating`, `body`, `photos JSONB`, `verified_purchase`, `status`, `created_at` | Reseñas públicas; única por usuario/negocio |
| `review_votes` | `review_id`, `user_id` | “Me sirvió” |
| `posts` | `id`, `author_user_id`, `business_id`, `body`, `media JSONB`, `status`, `created_at` | Publicaciones de usuarios y negocios |
| `post_likes` | `post_id`, `user_id` | Likes únicos |
| `post_comments` | `id`, `post_id`, `user_id`, `body`, `status`, `created_at` | Comentarios públicos |
| `follows` | `follower_id`, `target_type`, `target_user_id`, `target_business_id` | Seguir usuarios o negocios |
| `saved_businesses` | `user_id`, `business_id`, `created_at` | Guardados del perfil |
| `business_lists` | `id`, `owner_user_id`, `title`, `slug`, `description`, `is_curated`, `is_public` | Listas tipo “Joyitas del barrio” |
| `business_list_items` | `list_id`, `business_id`, `position`, `note` | Contenido de listas |
| `place_confirmations` | `id`, `business_id`, `user_id`, `latitude`, `longitude`, `created_at` | Confirmaciones de existencia; única por usuario/lugar |
| `explorer_events` | `id`, `user_id`, `event_key`, `event_type`, `points`, `ref_type`, `ref_id`, `metadata JSONB`, `created_at` | Ledger de XP auditable y anti-fraude |
| `explorer_badges` | `user_id`, `badge_key`, `awarded_at` | Insignias |
| `business_registration_requests` | ver sección 5 | Solicitudes de alta asistida del dueño |
| `invite_tokens` | `id`, `token`, `type`, `created_by`, `max_uses`, `uses`, `expires_at`, `prefill JSONB`, `created_at` | Invitaciones del super admin |
| `place_reports` | `id`, `business_id`, `reporter_user_id`, `reason`, `status`, `created_at` | Reportes de perfiles |
| `review_reports` | `id`, `review_id`, `reporter_user_id`, `reason`, `status` | Reportes de reseñas |
| `post_reports` | `id`, `post_id`, `reporter_user_id`, `reason`, `status` | Reportes de publicaciones |

Se reutilizan `business_claims` (reclamo de perfiles existentes) y `notifications` (nuevos tipos
sociales).

### 3.4 Cambios en `orders`

- Nuevas columnas: `fulfillment_mode` (`pickup`/`delivery`), `business_delivery_fee`,
  `customer_notes`, `business_notes`.
- Se eliminan columnas de repartidor, comisión, plataforma y reputación:
  `driver_id`, `requested_driver_id`, `driver_offer_expires_at`, `driver_points_awarded`,
  `driver_points_finalized`, `driver_wait_bonus_points`, `fulfiller_id`, `fulfiller_type`,
  `fulfillment_channel`, `platform_fee_*`, `commission_*`, `reputation_*`.
- `delivery_fee` se conserva como el envío cobrado por el negocio.
- Estados nuevos: `pending`, `accepted`, `ready`, `out_for_delivery`, `completed`, `cancelled`.
  Los valores históricos (`delivered`, `on_the_way`, `available`) se conservan legibles y se
  mapean en la UI.
- `payment_method`: `cash`, `transfer`, `other`; sin pasarela.

### 3.5 Tablas y columnas a eliminar

| Objeto | Acción |
|---|---|
| `drivers` | `DROP TABLE` tras respaldo |
| `driver_ratings` | `DROP TABLE` |
| `fraud_reports` | `DROP TABLE` |
| `platform_fee_charges`, `platform_fee_payments` | `DROP TABLE` |
| `business_commission_charges`, `business_commission_payments` | `DROP TABLE` |
| `offices` | `DROP TABLE` |
| `users.driver_requested`, `driver_requested_at`, `reputation_*` | `DROP COLUMN` |
| `businesses.self_fulfillment_*`, `pickup_enabled`, `delivery_enabled`, `direct_sales_enabled`, `direct_delivery_*`, `business_commission_*`, `reputation_exempt`, `fulfillment_suspended_*` | `DROP COLUMN` |
| `orders.*` de repartidor/comisión/reputación | `DROP COLUMN` |

**Antes de cualquier migración destructiva:** `pg_dump` completo a `backups/` y copia del `.env`.
No se reescriben pedidos históricos: solo se eliminan columnas y tablas sin uso nuevo.

## 4. Pines de comunidad y lugares no registrados

Objetivo: permitir recomendar lugares que no están en Google Maps **sin llenar el mapa de pines
duplicados**.

### 4.1 Principio

**Un perfil canónico por lugar, muchas recomendaciones.** El pin representa al lugar, no a la
recomendación. Las recomendaciones y reseñas viven dentro del perfil.

### 4.2 Flujo al soltar un pin

1. El usuario toca el mapa y suelta un pin.
2. El frontend llama `GET /api/places/nearby?lat&lng&radius=50`.
3. Si hay candidatos (misma zona y nombre parecido), muestra:
   - “¿Es este lugar?” con los perfiles existentes.
   - Opción “Sí, recomendar este” → crea una recomendación sobre el perfil existente.
   - Opción “No, es nuevo” → abre el formulario de alta.
4. El servidor **revalida** cercanía + nombre normalizado + celda dentro de una transacción.
   Si detecta duplicado, responde `409` con el candidato.
5. Si es nuevo, se crea un perfil con:
   - `profile_status = 'pending_confirmation'`
   - `created_by = usuario`
   - `active = true` (existe), pero **no visible en el mapa público** hasta confirmarse
   - `address_public = false` por defecto (ubicación aproximada)
6. El creador recibe **+10 XP** y el lugar entra a la bandeja de “por confirmar”.
7. Cuando alcanza las confirmaciones requeridas, pasa a `community`, se publica y el creador
   recibe el bono de publicación.

### 4.3 Confirmaciones

- **Novato:** 3 confirmaciones.
- **Explorador:** 2 confirmaciones.
- **Gallo:** 1 confirmación.
- **Viejito Sabio:** 0 (auto-publicación con check-in).
- **Equipo (super admin):** sin rango ni nombre de rol; no requiere confirmaciones y modera por permisos.
- Cada confirmación:
  - Es de una cuenta distinta.
  - Tiene **7+ días** de antigüedad.
  - Está a menos de **200 m** del lugar (geolocalización).
  - No viene del mismo dispositivo/IP que el creador.
  - Solo cuenta una vez por cuenta y lugar.
- La **primera confirmación** da **+40 XP** al creador aunque falten más.
- Al publicarse, el creador recibe **+50 XP extra**.
- Si en 30 días no se confirma, el lugar se archiva automáticamente.

### 4.4 Deduplicación

- `geohash` de ~150 m; **máximo 1 lugar comunitario por celda**.
- `place_key = normalizar(nombre) + '|' + round(lat,4) + '|' + round(lng,4)` con índice único.
- Búsqueda de cercanos con bounding box + Haversine (sin PostGIS).
- Coincidencia por nombre normalizado (minúsculas, sin acentos, sin sufijos como
  “restaurante”, “cocina”, “food”).
- Herramienta de **fusión** en super admin: mueve reseñas, posts, guardados y listas al perfil
  destino y elimina el duplicado.
- Si una celda ya tiene un lugar, la UI solo permite recomendar el existente o reportar que falta
  otro; el super admin puede autorizar excepciones.

### 4.5 Anti-spam

- **1 lugar nuevo por cuenta por día**; super admin sin límite.
- Cuenta con teléfono verificado.
- **Check-in** a menos de 100 m del pin al crear.
- **Foto obligatoria** del lugar.
- CAPTCHA al crear.
- El lugar no es público hasta tener las confirmaciones requeridas.
- Reportes, fusión de duplicados y ban masivo.
- Lugar falso comprobado: **−100 XP y strike**; 3 strikes = no puede crear más.

### 4.6 Privacidad de lugares clandestinos

- Los perfiles de comunidad muestran un pin **aproximado** (±200 m) y colonia, no la dirección exacta.
- El dueño, al reclamar, decide si publica la dirección exacta.
- Los pedidos a domicilio comparten la dirección solo con el negocio.

### 4.7 Reclamo y activación

- Se reutiliza el flujo de `business_claims` para perfiles de comunidad existentes.
- Al reclamar: `profile_status = 'active'`, `verified = true`, el dueño puede agregar productos,
  elegir `fulfillment_mode`, definir envío y publicar posts.
- Las reseñas y recomendaciones existentes se conservan.
- El creador original recibe **+150 XP**.

## 5. Gamificación: rangos de explorador

### 5.1 Principio

El XP se gana por **contribuir a la red**, no por pedir. Los pedidos dependen del negocio y no
siempre se completan, así que no otorgan XP. Cada cuenta es un personaje con rango, habilidad,
insignias y progreso.

### 5.2 Loop del novato

1. El novato está cerca de un lugar que no está en el mapa.
2. Lo agrega con nombre, categoría, foto, horario y pin.
3. El lugar queda “por confirmar” (no público).
4. Otro perfil cercano confirma que existe → **+40 XP** al creador.
5. Con las confirmaciones requeridas, el lugar se publica → **+50 XP extra**.
6. Si el dueño lo reclama → **+150 XP**.
7. Sube de rango, desbloquea habilidades y su lugar queda en el mapa.

### 5.3 Rangos

| Rango | XP | Confirmaciones para publicar | Habilidad |
|---|---:|---:|---|
| **Novato** | 0–149 | 3 | *Ojo de vecino*: agregar lugares |
| **Explorador** | 150–499 | 2 | *Confirmación*: validar lugares y crear listas |
| **Gallo** | 500–1,499 | 1 | *Cacareo*: presume los mejores lugares y crea listas |
| **Viejito Sabio** | 1,500+ | 0 (auto con check-in) | *Sabiduría*: auto-publicar y mentorizar |

> “Gallo” es el rango del que ya se sabe el barrio: presume lo que encuentra, arrastra gente y
> crea guías. Su habilidad se llama *Cacareo*. Icono de gallo, color rojo/dorado y animación de
> “¡Kikirikí!” al subir de rango.
>
> Las cuentas del equipo (**super admin**) no tienen rango ni nombre de rol; moderan por permisos.

### 5.4 Fuentes de XP

| Acción | XP | Límite |
|---|---:|---|
| Verificar teléfono | +50 | 1 vez |
| Verificar correo | +20 | 1 vez |
| Completar perfil | +30 | 1 vez |
| **Crear un lugar** | **+10** | 1/día |
| **Primera confirmación de otro** | **+40** | por lugar |
| **Lugar publicado** | **+50 extra** | por lugar |
| **Dueño reclama el lugar** | **+150** | por lugar |
| Reseña con texto | +15 | 1 por negocio |
| Reseña con foto | +10 extra | 1 por negocio |
| Reseña marcada “útil” | +2 | máx. 20/mes |
| Confirmar un lugar | +10 | máx. 5/día |
| Antigüedad | +10/mes | máx. +120 |
| Racha semanal | +10 | semanal |
| Lugar llega a 5 reseñas | +25 | por lugar |
| Primer lugar de la colonia | +50 | por colonia |
| Invitación aceptada | +25 | máx. 5/mes |

**No dan XP:** dar like, seguir, comentar sin valor, o pedir.

### 5.5 Ledger y anti-farming

- Todo XP se registra en `explorer_events` con `event_key` único por usuario
  (ej. `review:123`, `place:45:first_confirmation`, `age:2026-11`).
- Tope diario de **100 XP**.
- Confirmaciones ponderadas por cercanía, antigüedad y dispositivo.
- Reseñas sin compra verificada cuentan menos; con foto cuentan más.
- CAPTCHA y límites por IP/dispositivo.
- Auditoría de todas las acciones que dan XP.

### 5.6 Confianza y strikes

| Evento | Confianza |
|---|---:|
| Cuenta nueva | 50 |
| Teléfono verificado | +10 |
| Correo verificado | +5 |
| Perfil completo | +5 |
| Lugar confirmado por otros | +2 |
| Lugar reclamado por su dueño | +3 |
| Reseña útil | +1 (máx. +20) |
| Reporte válido en contra | −15 |
| Lugar falso ocultado | −30 |

- 3 reportes válidos = suspensión temporal para crear lugares.
- Lugar falso comprobado = ban y ocultamiento masivo de sus lugares.
- La confianza se muestra como insignia, no como castigo público.

### 5.7 Misiones e insignias

- **Primer pin:** agrega tu primer lugar → +20 XP extra.
- **Que te confirmen:** primera confirmación → +20.
- **Publicado:** llega a las confirmaciones requeridas → +50 extra.
- **Primer reclamo:** un dueño reclama tu lugar → +100 extra.
- **Crítico:** 3 reseñas → +30.
- **Guía del barrio:** 3 lugares publicados → +100.

Insignias: “Primer pin”, “Fundador del barrio”, “Ojo de halcón”, “Crítico”, “Guía”, “Racha de 4
semanas”, “Negocio verificado”.

### 5.8 Futuro (post-MVP)

- Animaciones e iconos por rango.
- Avatar de personaje y marcos de perfil.
- “Job advancement” con pantalla especial al subir de rango.
- Leaderboard por colonia (opt-in).
- Insignias coleccionables y misiones semanales.

## 6. Alta de negocio del dueño (sin documentos)

### 6.1 Candado de teléfono

- Solo usuarios con `phone_verified = true` pueden enviar el formulario.
- Si no está verificado: CTA “Verifica tu teléfono para continuar”.
- El backend valida lo mismo: `403 { error: "phone_not_verified" }`.

### 6.2 Flujo

1. El dueño entra a **“Registra tu negocio”**.
2. Llena: nombre, categoría, colonia/dirección, pin en el mapa, teléfono de contacto y notas.
3. Al enviar se crea una `business_registration_requests` con estado `new`.
4. El super admin recibe la solicitud en su panel y alerta por Telegram/email.
5. El super admin presiona **“Contactar por WhatsApp”**:
   - `https://wa.me/<telefono>?text=<mensaje prellenado>`.
6. La verificación se hace por conversación de WhatsApp. **No se suben documentos a la
   plataforma**; si el super admin necesita una foto o comprobante, lo pide por WhatsApp.
7. Si todo coincide, el super admin crea/activa el negocio con el formulario existente
   prellenado, asigna al dueño como administrador y marca `verified = true`.

### 6.3 Dos caminos

| Caso | Mecanismo | Tabla |
|---|---|---|
| El negocio ya tiene perfil de comunidad y el dueño lo reclama | Reclamo con aprobación | `business_claims` |
| El negocio no tiene perfil | Solicitud de alta asistida + WhatsApp | `business_registration_requests` |

Si hay un perfil de comunidad cerca, el formulario sugiere reclamarlo en vez de crear otro.

### 6.4 Tabla `business_registration_requests`

| Columna | Uso |
|---|---|
| `id` | PK |
| `user_id` | Quien solicita (FK `users`) |
| `business_name`, `category` | Datos del negocio |
| `address JSONB`, `latitude`, `longitude`, `neighborhood` | Ubicación |
| `contact_phone` | Teléfono de contacto (default: el de la cuenta) |
| `notes` | Comentarios del dueño |
| `source` | `form`, `invite`, `community_claim` |
| `business_id` | Si enlaza a un perfil existente |
| `status` | `new`, `contacted`, `scheduled`, `activated`, `rejected`, `cancelled` |
| `assigned_to` | Super admin que la atiende |
| `contacted_at`, `activated_business_id` | Seguimiento |
| `rejection_reason` | Si se rechaza |
| `created_at`, `updated_at` | Auditoría |

Límite: **1 solicitud por usuario cada 24 h**.

### 6.5 Panel del super admin

- Bandeja `/super/solicitudes` junto a reclamos y sugerencias.
- Filtros por estado.
- Detalle con datos, mapa, botón de WhatsApp, notas internas y cambio de estado.
- Botón **“Crear negocio”** que prellena el formulario existente.
- Al activar: negocio verificado, dueño asignado y solicitud marcada `activated`.

### 6.6 Invitaciones

- `invite_tokens` con tipo `business` o `explorer`.
- Opciones: un solo uso o varios, expiración, prellenado de ubicación.
- Para negocios: prellena el formulario, pero **sigue exigiendo teléfono verificado** y revisión.
- El super admin ve usos y a quién invitó.

## 7. Backend

### 7.1 API social

| Endpoint | Uso |
|---|---|
| `GET /api/feed` | Feed personalizado (seguidos + cercanos + tendencias) |
| `GET /api/businesses/:slug/posts` | Posts del negocio |
| `POST /api/posts` | Crear post (usuario o negocio) |
| `POST /api/posts/:id/like` | Like/deslike |
| `GET/POST /api/posts/:id/comments` | Comentarios |
| `POST /api/follows` | Seguir/dejar de seguir |
| `GET/POST /api/businesses/:slug/reviews` | Reseñas |
| `POST /api/reviews/:id/vote` | “Me sirvió” |
| `GET/POST /api/saved` | Guardados |
| `GET/POST /api/lists` | Listas y elementos |
| `GET /api/places/nearby` | Candidatos antes de crear un pin |
| `POST /api/places` | Crear perfil de comunidad |
| `POST /api/places/:id/confirm` | Confirmar existencia |
| `POST /api/places/:id/recommend` | Recomendar un lugar existente |
| `POST /api/reports` | Reportar perfil, reseña o post |
| `GET /api/discover` | Categorías, colonias, listas curadas, tendencias |
| `GET /api/explorer/me` | XP, rango, confianza, insignias y progreso |
| `POST /api/business-requests` | Solicitud de alta del dueño (solo teléfono verificado) |
| `GET /api/super/business-requests` | Bandeja del super admin |
| `POST /api/super/invites` | Generar invitación |

### 7.2 Pedidos

- `resolveFulfillmentChannel` se reemplaza por validación de `fulfillment_mode`.
- `menu_only`: el negocio no acepta pedidos; la UI oculta carrito y checkout.
- `pickup`: no pide dirección ni envío.
- `delivery`/`both`: pide dirección; suma `delivery_fee` del negocio.
- Sin repartidor, sin asignación, sin autoasignación, sin zonas, sin oficinas.
- Notificaciones al negocio en cada cambio de estado.

### 7.3 Servicios a eliminar

- `driverAutoAssignService`, `driverDeliveryService`, `driverRequestService`,
  `platformFeeService`, `storeFulfillmentService` (se reescribe), lógica de reputación en
  `orderService`, `userService` y `analyticsInsights` (se recorta).
- Rutas: `routes/driver.js`, `routes/super/offices.js`, `routes/super/units.js` (si era de
  repartidores), endpoints de comisión y reputación.
- Tests de repartidores, comisión y reputación.

## 8. Frontend

### 8.1 Nuevas páginas y componentes

- `/feed` — feed social con posts, likes y comentarios.
- `/perfil/:handle` — perfil público de usuario (rango, XP, insignias, recomendaciones, guardados).
- `/negocio/:slug` — perfil público enriquecido: reseñas, posts, menú, ubicación, botón de pedido
  según `fulfillment_mode`.
- `/explorar` — descubrimiento: categorías, colonias, listas curadas, tendencias, “joyitas”.
- `/listas/:slug` — lista curada o de usuario.
- `/mapa` — mapa con clustering y pines comunitarios.
- `/explorador` — progreso, misiones, insignias y rango.
- Componentes: `ReviewCard`, `ReviewForm`, `PostCard`, `PostComposer`, `CommentThread`,
  `FollowButton`, `SaveButton`, `ShareSheet`, `PlacePinSheet`, `PlaceCreateForm`,
  `PlaceConfirmSheet`, `BusinessModeBadge`, `RatingStars`, `RankBadge`, `XpBar`, `MissionCard`.

### 8.2 Cambios en páginas existentes

- `BusinessPage.jsx`: tabs de Menú / Reseñas / Posts / Info; botón de pedido condicionado a
  `fulfillment_mode`; compartir, seguir y guardar.
- `HomePage.jsx`: feed y recomendaciones en lugar de solo negocios.
- `DirectoryPage.jsx`: filtros por colonia, categoría y modo de venta.
- `CartPage.jsx` / `CheckoutPage.jsx` / `DeliveryStepPage.jsx`: sin repartidor; envío del negocio;
  pickup sin dirección; `menu_only` sin carrito.
- `pages/admin/StorePage.jsx`: selector de modo de venta y costo de envío.
- `pages/admin/*`: bandeja de reseñas y posts; responder reseñas.
- `pages/super/*`: moderación de reportes, fusión de duplicados, listas curadas y
  `/super/solicitudes`.
- Eliminar `pages/driver/**`, `components/driver/**` y enlaces del drawer/menú.

### 8.3 Navegación

- Bottom nav / drawer: Inicio, Explorar, Mapa, Pedidos, Perfil.
- El panel del negocio y el super admin se conservan.

## 9. Fases de implementación

### Fase 0 — Preparación

- [x] Branch `feat/social-network` creada.
- [x] Respaldo de DB y `.env` en `backups/`.
- [x] Línea base: lint limpio, 391 tests backend, 13 tests frontend y build OK.

### Fase 1 — Modelo social, lugares y gamificación

- [x] Migraciones no destructivas: tablas nuevas, columnas en `users` y `businesses`, backfill de
  coordenadas y modo de venta.
- [x] Ledger de XP, confirmaciones, rangos e insignias a nivel de datos.
- [x] Endpoints de lectura básicos (`/api/discover`, `/api/places/nearby`, `/api/explorer/me`,
  `/api/explorer/ranks`).
- [x] Sin cambios visibles todavía.
- [x] Verificado: 410 tests backend, 13 frontend, lint y build.

### Fase 2 — Pedidos sin repartidores

- [x] `fulfillment_mode` y envío del negocio.
- [x] Checkout adaptado; `menu_only` sin pedidos.
- [x] Estados de pedido simplificados (`accepted`, `ready`, `out_for_delivery`, `delivered`).
- [x] Módulo de repartidor **oculto** de la UI; el canal legacy `aytencargo` se conserva para
  pedidos históricos y se elimina en Fase 3.
- [x] Verificado: 433 tests backend, 17 frontend, lint y build.

### Fase 3 — Eliminación total de repartidores, comisión y reputación

- [x] Respaldo previo en `backups/pre-legacy-drop-20261117-112915.dump`.
- [x] Migración `drop-legacy-delivery.sql`: elimina `drivers`, `driver_ratings`, `fraud_reports`, `platform_fee_*`, `business_commission_*` y `offices`.
- [x] Borrado de rutas, servicios, repositorios, páginas, componentes, utilidades, tests y documentos legales de repartidores.
- [x] Pedidos solo con `pickup` o domicilio propio del negocio; sin comisión ni reputación por niveles.
- [x] Verificación: backend 360 tests, frontend 17 tests, lint y build.
- [ ] Limpieza posterior de columnas legacy en `users`, `businesses` y `orders` (no bloquea la operación).

### Fase 4 — API social

- [x] Reseñas, posts, likes, comentarios, follows, guardados, listas y reportes.
- [x] Feed y descubrimiento.
- [ ] Notificaciones sociales (pendiente; se retoman en Fase 6).

### Fase 5 — UI social

- [x] Perfil de negocio con reseñas y posts (panel de comunidad).
- [x] Feed, perfil de usuario, guardados y seguir.
- [x] Composer de posts para negocios y usuarios.
- [ ] Compartir en WhatsApp/redes (pendiente; Fase 8).

### Fase 6 — Pines comunitarios y gamificación

- [x] Alta de lugares con deduplicación, check-in, ubicación aproximada y un lugar por día.
- [x] Confirmaciones con check-in, publicación al umbral, XP, rangos, misiones e insignias.
- [ ] Moderación y fusión de duplicados (pendiente).
- [ ] Listas curadas en UI (la API ya permite crearlas; falta pantalla).
- [ ] Clustering de pines en el mapa (la deduplicación por celda ya evita duplicados).

### Fase 7 — Alta asistida del dueño e invitaciones

- [x] Formulario con candado de teléfono verificado.
- [x] `business_registration_requests`, bandeja `/super/altas` y botón de WhatsApp.
- [x] Invitaciones `/super/invitaciones` con enlace copiable, prellenado y compartir.
- [x] Sin documentos y 1 solicitud cada 24 horas.
- [x] Vínculo automático con perfiles de comunidad.

### Fase 8 — Viralidad y SEO

- [x] Open Graph/Twitter cards por negocio y perfil.
- [x] Sitemap dinámico y `robots.txt`.
- [x] Compartir con Web Share API/WhatsApp en negocio, posts y perfil.
- [x] PWA y manifest existentes.

### Fase 9 — Pruebas, documentación y cierre

- Tests backend/frontend de cada módulo.
- Actualización de `docs/`, `AGENTS.md`, `docs/plans/README.md` y `docs/file-inventory.md`.
- Mover este plan a `docs/plans/done/` con los SHAs.

## 10. Pruebas

### Backend

- Alta de negocio y publicación inmediata.
- `menu_only` no permite pedidos.
- `pickup` no pide dirección ni envío.
- `delivery` suma el envío del negocio y no usa repartidor.
- Reseñas: única por usuario/negocio, compra verificada, moderación.
- Posts, likes, comentarios, follows, guardados y listas.
- Pines: deduplicación por celda, cercanía y nombre; límite 1/día; reportes; fusión.
- Confirmaciones: 3/2/1/0 según rango; 7+ días; 200 m; sin mismo dispositivo/IP.
- XP: primera confirmación +40, publicación +50, reclamo +150; tope diario; ledger sin duplicados.
- Rangos: transición en 150/500/1,500; habilidades y límites.
- Alta de dueño: 403 sin teléfono verificado; 1 solicitud/24 h; WhatsApp link; activación.
- Eliminación de módulos: no quedan referencias a repartidor/comisión/reputación.

### Frontend

- Checkout en los cuatro modos.
- Perfil de negocio con tabs y compartir.
- Feed con like/comentario.
- Perfil de usuario con rango, XP e insignias.
- Mapa con clustering, alta de pin y confirmación.
- Formulario de dueño con candado de teléfono.
- Accesibilidad AA y navegación por teclado.

## 11. Criterios de aceptación

- [ ] Cualquier negocio se registra y publica su perfil gratis al instante.
- [ ] El negocio elige `pickup`, `delivery`, `both` o `menu_only`.
- [ ] En `menu_only` el cliente ve el menú pero no puede pedir.
- [ ] En `pickup` no se pide dirección ni envío.
- [ ] En `delivery` el envío lo define el negocio.
- [ ] No existe red de repartidores ni asignación de pedidos.
- [ ] No existe comisión de plataforma ni pagos en línea.
- [ ] Un novato puede agregar un lugar cercano con foto y check-in.
- [ ] El lugar no es público hasta tener las confirmaciones requeridas.
- [ ] La primera confirmación da +40 XP y la publicación +50 extra.
- [ ] Los rangos cambian las confirmaciones requeridas (3/2/1/0).
- [ ] El XP se registra en un ledger auditable y tiene tope diario.
- [ ] Los usuarios pueden reseñar, recomendar, seguir, guardar y comentar.
- [ ] Los negocios pueden publicar posts y responder reseñas.
- [ ] Los dueños solo pueden enviar el formulario con teléfono verificado.
- [ ] El super admin contacta por WhatsApp y activa manualmente, sin documentos.
- [ ] El mapa no muestra pines duplicados y usa clustering.
- [ ] El super admin puede moderar reportes y fusionar duplicados.
- [ ] Lint, tests y build pasan.

## 12. Riesgos

1. **Migración destructiva:** borrar tablas/columnas puede romper historial. Mitigación: respaldo
   previo, migraciones por fase y verificación de pedidos históricos.
2. **Spam de pines:** mitigado con 1/día, check-in, foto, 3 confirmaciones, antigüedad, dispositivo
   y clustering.
3. **Perfiles sin consentimiento:** mitigado con estado `community`, reclamo y reporte.
4. **Pérdida de ingresos:** sin comisión ni pagos en línea no hay monetización inicial.
5. **Alcance grande:** se implementa por fases; cada fase debe quedar funcional y verificable.
6. **Contenido UGC:** requiere moderación y términos claros.
7. **Verificación sin documentos:** depende del criterio del super admin por WhatsApp; si aparece
   fraude, se puede reactivar la carga de comprobantes sin rehacer el flujo.

## 13. Fuera de alcance (por ahora)

- Pagos en línea y comisión futura.
- DMs sociales entre usuarios.
- Multi-sucursal por negocio.
- Apps móviles nativas.
- Publicidad pagada dentro de la plataforma.
- Sistema de reputación por niveles/saldos.
- Repartidores propios de Aytencargo.
- Animaciones e iconos de rango (se planean para después del MVP).

## 14. Documentación a actualizar al implementar

- `AGENTS.md`: quitar la fila de reputación y agregar la de red social y exploradores.
- `docs/plans/README.md`: mover este plan a `done/` al cerrar.
- `docs/specs/reputation.md`: eliminar o reemplazar por `docs/specs/reviews.md` y
  `docs/specs/explorers.md`.
- `docs/rules/backend-rules.md` y `docs/rules/design-rules.md`: quitar referencias a repartidores.
- `docs/file-inventory.md`: actualizar páginas y módulos.
- `README.md`: nuevo enfoque de producto.
