# Plan: ecomdelivery — Plataforma de delivery multi-negocio

> **Estado:** Implementado — repo `ecomdelivery` (fases 0–12 completas). Commit final: `9027ddc` (`feat(deploy): docker + nginx 2 dominios + CI + tests`). Este documento es copia histórica del plan original; la copia canónica vivía en `gs-ecom/docs/plans/done/ecomdelivery.md`.

## 1. Contexto

`gs-ecom` es un SaaS multi-tenant (un negocio = un esquema `tenant_<slug>`). Se requiere un producto hermano: una **plataforma de delivery multi-negocio** donde los clientes compran en comercios locales y los repartidores entregan. La diferencia estructural fundamental: aquí hay **una sola base de datos global** y los negocios son **filas** en una tabla `businesses`, no esquemas independientes.

El proyecto vivirá en `ecomdelivery/` (folder dentro del directorio raíz de gs-ecom) con **repo git independiente** (se agregará al `.gitignore` de gs-ecom). La estrategia de construcción es **copia selectiva archivo por archivo** desde gs-ecom — no `cp -r` — para no arrastrar piezas que no encajan.

## 2. Objetivo y alcance

App **mobile-only** con 4 roles:

| Rol | Quién es | Qué hace |
|---|---|---|
| **Cliente** (default) | Cualquier registrado | Navega, agrega al carrito, pide, paga en efectivo |
| **Admin de negocio** | Cliente promovido por super admin + asignado a negocio(s) | Gestiona productos, precios, SKU, logo/banner de SU negocio |
| **Repartidor** | Cliente convertido (solicitud por WhatsApp + activación del super admin) | Recibe notificaciones de pedidos en su zona, acepta, entrega |
| **Super admin** | Cuenta(s) dueña(s) de la plataforma | Todo: alta de negocios, usuarios, promociones de rol, todas las órdenes, entregar cualquier orden |

## 3. Decisiones confirmadas

| # | Decisión | Elección |
|---|---|---|
| D1 | Carrito | **Un negocio por pedido** (estilo Rappi). Agregar de otro negocio ofrece vaciar el carrito |
| D2 | Ubicación de repartidores | **Domicilio/zona registrada** (coordenada fija en `drivers`), no geolocalización en vivo |
| D3 | Contraseña dinámica (promover admins) | **TOTP** con app autenticadora (`otplib` + QR) |
| D4 | Git | Repo independiente en `ecomdelivery/` |
| D5 | Unidades de venta | **`unit_definitions` GLOBAL** (sin `business_id`): las crea el super admin y las reutilizan todos los productos de todos los comercios. Pieza por default, step configurable por unidad (medio kilo 0.5, cuarto de kilo 0.25, etc.) |
| D6 | Pagos | Solo **efectivo** en v1. `terminal` queda como valor de `payment_method` a futuro, sin integración |
| D7 | Desktop | No se construye. Solo mobile |
| D8 | Stack | Idéntico a gs-ecom (ver §5) |
| D9 | Inventario | **No hay stock**. Solo flag `available` por producto |
| D10 | Precios | **Fijos**. Sin `variable_price`, sin `show_price` |
| D11 | Catálogo global de productos | Plantillas globales (`catalog_products`) gestionadas por super admin; cada negocio **elige e importa productos individuales** (NO el catálogo completo) poniendo **su propio precio** — mecanismo de importación selectiva ya probado en gs-ecom (master catalog) |

## 4. Dominios y URLs

```
aytencargo.com                 → Home de marca: modal "Apoya el Comercio Local"
                                 (mapa SVG de México con Jalisco resaltado) →
                                 al cerrar: directorio de negocios (estilo Rappi/Didi, distribución propia)
delivery.aytencargo.com        → La app (este proyecto): home con negocios, promos y productos
delivery.aytencargo.com/:slug  → Mini página de cada negocio (banner, logo, promos destacados, productos)
delivery.aytencargo.com/mapa   → Vista de mapa con todos los comercios + filtro "en mi rango"
restaurantes.aytencargo.com    → Servicio existente. NO se toca
```

## 5. Stack tecnológico

Mismo que gs-ecom (probado y conocido):

| Capa | Tecnología |
|---|---|
| Backend | Node.js + Express, sin ORM, CommonJS, `cluster` nativo |
| Base de datos | PostgreSQL — **una DB, todo en esquema `public`** |
| Caché / pub-sub | Redis (ioredis, opcional — fallback silencioso) |
| Frontend | React 19 + Vite, Tailwind CSS 4 (tokens `ate-*`), React Router 7, TanStack Query 5 |
| Mapas | Google Maps vía `@vis.gl/react-google-maps` (misma integración que gs-ecom) |
| Imágenes | multer + sharp → WebP, servidas como estáticos |
| Auth | JWT local (login teléfono + contraseña), OTP SMS vía Twilio Verify |
| Notificaciones | Nodemailer (email) + WhatsApp (Twilio) |
| Tiempo real | SSE nativo + Redis pub/sub |
| TOTP | `otplib` (backend) + QR para enrolamiento |
| Producción | Docker Compose + nginx (server blocks para `aytencargo.com` y `delivery.aytencargo.com`) |
| Tests | Jest + Supertest + Playwright |

## 6. Modelo de datos

Todo en esquema `public` de una sola DB. Migraciones con el patrón de `single-tenant-setup.js` de gs-ecom: `init.sql` + tracking en `schema_migrations`, idempotente, corre al arranque en el proceso primario.

### 6.1 Usuarios y roles

```sql
users (
  uid VARCHAR PK,                  -- "local_" + 32 hex (mismo patrón gs-ecom)
  phone VARCHAR(10) UNIQUE NOT NULL,        -- login
  email VARCHAR UNIQUE NOT NULL,                     -- obligatorio en registro
  password_hash VARCHAR NOT NULL,
  first_name VARCHAR NOT NULL,
  last_name VARCHAR NOT NULL,
  phone_verified BOOLEAN DEFAULT false,
  email_verified BOOLEAN DEFAULT false,
  is_super_admin BOOLEAN DEFAULT false,     -- único rol global en users
  suspended BOOLEAN DEFAULT false,
  totp_secret VARCHAR,                      -- solo super admins (acciones sensibles)
  totp_enabled BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT now()
)

business_members (                 -- admins de negocio
  user_id VARCHAR REFERENCES users(uid),
  business_id INTEGER REFERENCES businesses(id),
  role VARCHAR DEFAULT 'admin',
  created_at TIMESTAMP DEFAULT now(),
  PRIMARY KEY (user_id, business_id)
)

drivers (                          -- perfil de repartidor
  user_id VARCHAR PK REFERENCES users(uid),
  active BOOLEAN DEFAULT false,             -- super admin lo activa tras entrenamiento
  is_available BOOLEAN DEFAULT false,       -- toggle "disponible" del repartidor
  base_latitude NUMERIC(9,6),               -- zona/domicilio registrado (D2)
  base_longitude NUMERIC(9,6),
  created_at TIMESTAMP DEFAULT now()
)
```

### 6.2 Negocios y catálogo

```sql
businesses (
  id SERIAL PK,
  slug VARCHAR UNIQUE NOT NULL,    -- URL /:slug — regex ^[a-z0-9][a-z0-9-]*$
  name VARCHAR NOT NULL,
  description TEXT DEFAULT '',
  logo VARCHAR, banner VARCHAR,    -- rutas a /images/<slug>/...
  address JSONB DEFAULT '{}',      -- { street, colonia, city, zip, latitude, longitude }
  hours JSONB DEFAULT '{}',        -- MISMO shape que brand.hours de gs-ecom:
                                   -- { enabled, schedules:[{id,open,close}], dayScheduleIds:{monday:"s1",...} }
  timezone VARCHAR DEFAULT 'America/Mexico_City',
  delivery_max_distance_km NUMERIC(5,2) DEFAULT 0.5,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT now()
)

categories (
  id SERIAL PK,
  business_id INTEGER REFERENCES businesses(id),
  name VARCHAR NOT NULL
)

unit_definitions (                 -- GLOBAL (sin business_id) — la gestiona el super admin
  id SERIAL PK,
  key VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(50) NOT NULL DEFAULT '',
  short_label VARCHAR(10) NOT NULL DEFAULT '',
  step NUMERIC(10,3) NOT NULL DEFAULT 1,     -- 0.5 = medios, 0.25 = cuartos
  decimals INTEGER NOT NULL DEFAULT 0,
  is_preset BOOLEAN NOT NULL DEFAULT false,
  active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0
)
-- Presets sembrados una vez en migración (mismos de gs-ecom):
-- ('pieces','Pieza','pz',1,0), ('kg','Kilo','kg',0.25,2), ('l','Litro','l',0.25,2),
-- ('ml','Mililitro','ml',1,0), ('caja','Caja','cja',1,0)

catalog_products (                 -- catálogo GLOBAL de plantillas (super admin)
  id SERIAL PK,
  name VARCHAR NOT NULL,
  description TEXT DEFAULT '',
  category_name VARCHAR,                     -- categoría sugerida (texto libre)
  unit_key VARCHAR(20) REFERENCES unit_definitions(key),
  image VARCHAR,
  suggested_price NUMERIC(10,2),
  active BOOLEAN DEFAULT true
)
-- Un negocio IMPORTA desde aquí: se crea su fila en products (copia
-- independiente) con SU precio. Cambios posteriores a la plantilla no
-- afectan productos ya importados.

products (
  id SERIAL PK,
  business_id INTEGER REFERENCES businesses(id),
  category_id INTEGER REFERENCES categories(id),
  name VARCHAR NOT NULL,
  description TEXT DEFAULT '',
  sku VARCHAR,                     -- libre por negocio, índice (business_id, sku)
  price NUMERIC(10,2) NOT NULL,    -- fijo (D10)
  unit_key VARCHAR(20) NOT NULL DEFAULT 'pieces',   -- → unit_definitions.key (global, D5)
  image VARCHAR,
  images JSONB DEFAULT '[]',
  available BOOLEAN DEFAULT true,  -- sin stock; solo disponible/no disponible (D9)
  is_featured BOOLEAN DEFAULT false,              -- aparece en "promos destacados"
  catalog_id INTEGER,            -- plantilla de origen (anti-duplicado al importar)
  created_at TIMESTAMP DEFAULT now()
)
```

### 6.3 Direcciones y órdenes

```sql
addresses (                        -- shape copiada de gs-ecom
  id SERIAL PK,
  user_id VARCHAR REFERENCES users(uid),
  label VARCHAR, street VARCHAR, ext_num VARCHAR, colonia VARCHAR,
  city VARCHAR, zip VARCHAR,
  latitude NUMERIC(9,6), longitude NUMERIC(9,6),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT now()
)

orders (
  id SERIAL PK,
  order_number VARCHAR UNIQUE NOT NULL,     -- visible para repartidores post-entrega
  user_id VARCHAR REFERENCES users(uid),
  business_id INTEGER REFERENCES businesses(id),
  driver_id VARCHAR REFERENCES users(uid),  -- NULL hasta que alguien acepta
  status VARCHAR DEFAULT 'pending',
    -- pending → accepted → delivered
    --         → cancelled (cliente/super admin)
    --         → unfulfilled (negocio no pudo surtir)
  address_id INTEGER REFERENCES addresses(id),
  items_count INTEGER NOT NULL,             -- para fee y privacidad
  subtotal NUMERIC(10,2) NOT NULL,
  delivery_fee NUMERIC(10,2) NOT NULL,      -- calculado server-side
  total NUMERIC(10,2) NOT NULL,
  payment_method VARCHAR DEFAULT 'cash',
  unfulfilled_reason TEXT,
  accepted_at TIMESTAMP, delivered_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
)

order_products (                   -- snapshot (precios fijos, inmutable)
  order_id INTEGER REFERENCES orders(id),
  product_id INTEGER,
  name VARCHAR NOT NULL,
  unit_key VARCHAR(20) NOT NULL DEFAULT 'pieces',
  quantity NUMERIC(10,3) NOT NULL,          -- soporta 0.5, 0.25, etc.
  price NUMERIC(10,2) NOT NULL,
  subtotal NUMERIC(10,2) NOT NULL,
  note TEXT
)
```

### 6.4 Tablas de soporte (copiadas de gs-ecom, limpias)

- `phone_verifications` — OTP SMS (mismo shape; se corrige el bug de `verify()` y se elimina el archivo duplicado `src/notifications/otp.js`).
- `email_verifications` — **una sola tabla** (en gs-ecom hay dos shapes distintos; aquí se consolida: token de link para verificar email).
- `password_reset_tokens` — reset por email o por teléfono (OTP).
- `settings` — key/value global de plataforma (ej. `driver_notify_radius_km`, `base_delivery_fee`, `fee_items_step`).

## 7. Reglas de negocio

### 7.1 Unidades de venta (D5) y catálogo global (D11)

- Las unidades son **globales**: `unit_definitions` no lleva `business_id`. Las crea y edita el **super admin**; todos los productos de todos los comercios las reutilizan.
- Cada producto tiene **una** unidad de venta (`unit_key`). Default: `pieces` si no se selecciona otra.
- `step` y `decimals` configurables por unidad. Ejemplos: "Medio kilo" (`step=0.5, decimals=2`), "Cuarto de kilo" (`step=0.25, decimals=2`).
- El selector de cantidad en el catálogo respeta el `step` de la unidad del producto (reutiliza `QuantityEditor.jsx` de gs-ecom, que ya maneja steps).
- Cantidades `NUMERIC(10,3)` en carrito y `order_products`.
- CRUD de unidades: `routes/admin/units.js` + `UnitManagerModal.jsx` + `useUnitManager.js` de gs-ecom, movidos a scope global bajo `/_super/units`.
- **Catálogo global de productos (D11)**: el super admin mantiene `catalog_products` (plantillas con nombre, imagen, unidad y precio sugerido; sembrada inicialmente desde los JSON de gs-ecom: abarrotes, frutas-verduras). El negocio **elige productos individuales** de la plantilla — NO se importa el catálogo completo — y pone **su precio** a cada uno. Se reutiliza casi tal cual el mecanismo de gs-ecom: UI tipo `CatalogSelector.jsx` (explorar → seleccionar → importar) + `seedFromCatalog` (crea categorías faltantes, copia imágenes al directorio del negocio, anti-duplicado por `catalog_id`). Copia independiente: cambios a la plantilla no afectan lo ya importado.
- **Envío con cantidades fraccionadas**: el conteo para el fee usa `CEIL(SUM(quantity))` (2.5 kg + 1 pieza = 3.5 → cuenta como 3.5; confirmado, ver §15).

### 7.2 Costo de envío

- `$10 base + $10 por cada 7 productos`: `fee = base_fee × CEIL(conteo / 7)` con `base_fee=10` (configurable en `settings`).
- **Calculado siempre en el backend** al crear la orden (corrige el hallazgo de gs-ecom donde el fee lo mandaba el cliente sin validación).

### 7.3 Rango de entrega

- `haversine(cliente.dirección, negocio.address) ≤ businesses.delivery_max_distance_km` (helper `distance.js` de gs-ecom).
- Se valida en **dos momentos**:
  1. **Al agregar al carrito** (UX): si está fuera de rango se muestra el mensaje exacto: *"No es posible agregar productos de este comercio por la distancia de entrega. Puedes seleccionar productos de otro negocio. Estamos trabajando para expandir nuestro servicio."*
  2. **Al crear la orden** (autoritativo): 403 `delivery_out_of_range`.

### 7.4 Horarios

- Misma lógica `validateBusinessHours` de gs-ecom: `hours` JSONB + `timezone` del negocio; día sin schedule = cerrado.
- Orden rechazada fuera de horario: 403 `outside_hours`. En UI el negocio se muestra como "cerrado" y no permite agregar al carrito.

### 7.5 Ciclo de vida de la orden

```
pending ──→ accepted ──→ delivered
   │           │
   │           └──→ pending (repartidor renuncia: driver_id=NULL, re-notifica)
   ├──→ cancelled (cliente antes de aceptación, o super admin)
   └──→ unfulfilled (negocio no pudo surtir → cliente notificado)
```

- `delivered` es inmutable.
- **Cancelar o modificar**: el cliente puede cancelar **o modificar** su pedido mientras esté `pending` (nadie lo ha aceptado). Modificar recalcula el fee server-side y re-valida rango y horario; dispara notificación `order_modified` a super admin y admins del negocio (patrón `notifyOrderModified` de gs-ecom). Después de `accepted`, solo el super admin puede cancelar.
- Al crearse (`pending`): notifica a (a) super admins (todas las órdenes), (b) repartidores `active + is_available` cuya coordenada base esté dentro del radio de notificación del cliente (`settings.driver_notify_radius_km`, default 0.5 km — confirmado), (c) admins del negocio.

### 7.6 Aceptación por repartidor (atómica)

```sql
UPDATE orders SET driver_id=$1, status='accepted', accepted_at=now()
WHERE id=$2 AND status='pending' AND driver_id IS NULL
RETURNING *;
-- 0 filas → otro la tomó: 409 order_already_taken
```

- Super admin usa el mismo endpoint **sin chequeo de rango**, pero el `driver_id IS NULL` lo protege: si un repartidor aceptó primero, no se la puede quitar (conserva acceso de lectura total).
- Renuncia: `UPDATE ... SET driver_id=NULL, status='pending' WHERE id=$1 AND driver_id=$2 AND status='accepted'` → re-notifica a repartidores en zona.

### 7.7 Privacidad post-entrega

- El repartidor ve datos completos (dirección, nombre, productos) **solo mientras la orden está activa** (`accepted` y asignada a él).
- `GET /driver/orders/history` → solo `order_number` + `delivered_at`. Los datos quedan en DB como historial, sin acceso para repartidores.

### 7.8 Roles y permisos

- Todo registrado nace **cliente**.
- `requireSuperAdmin`: `users.is_super_admin`.
- `requireBusinessAdmin`: JOIN `business_members` con el `business_id` del request.
- `requireDriver`: `drivers.active = true`.
- Un admin de negocio recién promovido **no tiene acceso a nada** hasta que el super admin le asigne negocio(s) en `business_members`.

### 7.9 TOTP para acciones sensibles (D3)

- Super admin enrola TOTP una vez (QR con `otplib` + `qrcode`).
- Acciones que exigen código TOTP válido: promover cliente → admin de negocio, asignar/retirar negocio a un admin, convertir cliente → repartidor, activar/desactivar repartidor.
- Endpoint: `POST /_super/users/:uid/<acción> { totp }` → 403 `totp_invalid` si falla.

### 7.10 Flujo "no surtido"

- Super admin (o admin del negocio) marca la orden `unfulfilled` con razón opcional → el cliente ve en su orden: *"El negocio no ha podido surtir tu mercancía"* + notificación (SSE + email/WhatsApp).
- Complemento preventivo: el admin de negocio apaga `available` del producto para que deje de ordenarse.

## 8. Flujos de usuario

### 8.1 Registro y login de cliente

1. **Paso 1**: número de teléfono → SMS OTP (Twilio Verify) → verificación.
2. **Paso 2**: nombre y apellido.
3. **Paso 3**: email + contraseña (todos obligatorios) → se crea la cuenta → se envía correo de verificación (para notificaciones).
4. **Paso 4**: registro de domicilio con mapa (mismo wizard de gs-ecom). **Saltable**, pero sin dirección: no puede agregar al carrito ni pedir.
5. **Login**: teléfono + contraseña.

### 8.2 Gate de ubicación y carrito

- **Invitado** intenta agregar: popup para seleccionar ubicación en el mapa (guardada en localStorage) → valida rango → permite agregar. Al proceder al pedido: flujo de registro (§8.1).
- **Loggeado sin dirección**: se le pide registrarla (pantalla del paso 4); sin ella no agrega ni pide.
- **Loggeado con dirección**: agrega libremente si está en rango; si no, mensaje de §7.3.
- Carrito de **un solo negocio** (D1): agregar de otro negocio → diálogo "vaciar carrito y cambiar de negocio".

### 8.3 Repartidor

- En configuración de cuenta: botón **"Quiero ser repartidor"** → deep link `wa.me` al canal de entrenamiento → super admin lo activa (`drivers.active=true` con TOTP) y registra su zona base.
- Vista "Pedidos disponibles" (diseño nuevo): pedidos `pending` en su zona → **Aceptar** (el primero gana) → ve detalle completo → **Entregado** o **Renunciar**.
- Historial: solo número de orden y fecha.

### 8.4 Admin de negocio

- Vista de productos de su negocio: disponibilidad rápida, ajuste de precios rápido, importar/exportar CSV, cambiar imágenes, importar catálogo con IA, **importar productos del catálogo global** poniendo su precio, seleccionar unidad de venta (del catálogo global de unidades).
- Personalización: logo y banner de su mini página.
- **No** procesa órdenes en v1 (eso es super admin + repartidores); ve las órdenes de su negocio en **solo lectura** (confirmado).

### 8.5 Super admin

- Vista de todos los usuarios registrados → promover a admin (TOTP) → asignar negocio(s) (TOTP) → convertir en repartidor (TOTP).
- CRUD completo de negocios: alta con dirección y pin en mapa, horario, rango de entrega, logo/banner, productos y precios de cualquier negocio.
- Gestiona las **unidades globales** (`/_super/units`) y el **catálogo global de productos** (`catalog_products`).
- Recibe **todas** las órdenes nuevas; puede aceptar cualquiera sin límite de rango (si ningún repartidor la tomó antes); procesa y entrega.
- Vista de órdenes **sin** "nueva venta" (walk-in no se porta).

## 9. Reutilización desde gs-ecom (copiar + adaptar)

### 9.1 Backend

| Pieza | Origen en gs-ecom | Adaptación |
|---|---|---|
| Boot cluster + orden de middlewares | `index.js`, `src/boot/worker.js` | Quitar `resolveTenant`, rutas de tenants, Stripe y suscripciones |
| Migraciones idempotentes | `db/single-tenant-setup.js` | Patrón directo con `init.sql` propio |
| OTP teléfono (Twilio Verify) | `routes/tenants/signup.js`, `helpers/notifications.js` | Quitar lógica de tenant; corregir bug de `verify()`; eliminar duplicado `src/notifications/otp.js` |
| Auth service + middleware | `src/services/authService.js`, `middleware/auth.js` | Login teléfono+password tal cual; nuevos `requireSuperAdmin`/`requireBusinessAdmin`/`requireDriver` |
| Haversine + validación de rango | `helpers/distance.js`, `orderService.validateDeliveryRange` | Casi tal cual |
| Horarios | `orderService.validateBusinessHours` + shape `brand.hours` | Mover a `businesses.hours` |
| Imágenes | `helpers/images.js` | `subDir` = slug del negocio |
| SSE + Redis pub/sub | `helpers/sse.js`, `helpers/events.js`, `routes/events.js` | Canales: `user:<uid>`, `business:<id>`, `drivers`, `super` |
| Cache, rate limit, errorHandler, validate | `helpers/cache.js`, `middleware/*` | Tal cual |
| Productos + import CSV | `routes/products.js`, `src/services/productService.js` | Scope `business_id`; quitar stock/groupings/combos/`variable_price`/`show_price` |
| **Unidades** | `routes/admin/units.js` | Scope **global** (`/_super/units`) en vez de por tenant |
| Catálogo con IA | `routes/ai.js` (`parse-catalog`, `extract-text`) | Solo esas dos; fuera `parse-order`, voz y transcribe |
| Importación desde master catalog | `helpers/catalogs.js` (`seedFromCatalog`), `POST /admin/products/seed-from-catalog` | Casi tal cual (selección individual, copia imágenes, anti-duplicado por `catalog_id`); fuente: JSON por giro → tabla global `catalog_products` |
| Geocode + CP proxy | endpoints en `worker.js` | Tal cual |
| Notificaciones email/WhatsApp | `helpers/notifications.js`, `helpers/whatsapp.js` | Quitar Telegram y lógica por tenant |

### 9.2 Frontend

| Pieza | Origen en gs-ecom | Adaptación |
|---|---|---|
| Stack de direcciones con mapa | `MapSection`, `AddressSearch`, `AddressFields`, `AddressWizard`, `addressService`, `geocoding.js`, `postalCode.js`, `distance.js` | **Casi 100% tal cual** (Google Maps, pin estilo Uber) |
| OrderFlow 3 pasos | `OrderFlow.jsx` + `CartReview`, `OrderSummary`, `ProductSheet`, `PaymentMethodPicker`, `OrderConfirmationModal` | Quitar pickup/colaboración/IA; pago solo efectivo |
| `useCart` | `hooks/useCart.js` | Key por negocio: `cart:<businessId>`; respeta `step` de unidad |
| Selector de cantidad con step | `QuantityEditor.jsx` | Tal cual (ya soporta steps) |
| Header móvil + app launcher | `MobileHeader.jsx`, `SideDrawer.jsx`/`MobileMenu.jsx` | Menú configurable **por rol** |
| Sistema de diseño | `ui/ATE*`, `ToastContext`, `UIContext`, skeletons, tokens `ate-*` | Tal cual (reglas en `docs/rules/design-rules.md` aplican igual) |
| Vista de productos admin | `ProductsPage.jsx` + `useAdminCatalog` + `QuickEditModal` + `PriceUpdateTable` + CSV + `CatalogAIModal` + `UnitManagerModal` + `useUnitManager` | Solo mobile; quitar stock/precios variables/groupings/combos; **agregar export CSV** (no existe en gs-ecom) |
| apiClient + React Query persist | `services/apiClient.js`, `App.jsx` | Query keys namespaced por `businessId` |
| Registro con OTP | `usePhoneVerification`, páginas auth | Wizard de 4 pasos (§8.1) |
| Directorio de tiendas | `TenantsDirectory.jsx` | Referencia para home/directorio de negocios |
| Selector de catálogo | `features/onboarding/components/CatalogSelector.jsx` | Casi tal cual: explorar plantilla global → seleccionar productos individuales → importar con precio propio |

## 10. Construcción desde cero

1. Home `aytencargo.com`: modal "Apoya el Comercio Local" + mapa SVG México/Jalisco + directorio. El modal **aparece en cada visita/recarga** de la página principal (sin recordar cierre).
2. Home de delivery: feed de negocios + promos destacadas + productos.
3. Mini página `/:slug` por negocio (banner, logo, promos, productos).
4. Vista de mapa con filtro "en mi rango de entrega".
5. Gate de ubicación para invitados (popup con mapa) y bloqueo para loggeados sin dirección.
6. Vistas de repartidor: disponibles, aceptar/renunciar, entrega activa, historial limitado.
7. Vistas de super admin: usuarios + TOTP, asignación de negocios, CRUD de negocios con pin en mapa, todas las órdenes, unidades globales, catálogo global de productos.
8. Flujo "no surtido" (§7.10).
9. Botón "Quiero ser repartidor" con deep link a WhatsApp.
10. Export CSV de productos (no existe en gs-ecom).
11. `order_number` legible (ej. `AYT-000123`).

## 11. Lo que NO se porta

Multi-tenant (middleware, esquemas, `tenant_members`), planes/suscripciones/Stripe Connect, super-admin de tenants, precios variables, `show_price`, inventario/stock, groupings, combos, AI order assist, voz/transcribe, colaboración en pedidos, impresión térmica, ventas mostrador (walk-in), lista de compras, favoritos (v1), Telegram.

## 12. Estructura del proyecto

```
ecomdelivery/
├── backend/           → misma organización que gs-ecom (middleware/, routes/, helpers/, db/, services/)
├── frontend/          → SPA mobile-only (src/pages, src/features, src/contexts, src/hooks, src/ui)
├── e2e/               → Playwright
├── scripts/           → dev, tests, deploy
├── docs/              → AGENTS.md propio + architecture.md + plans/
├── docker-compose.yml
└── example.env
```

## 13. API (borrador de rutas)

```
# Público / auth
POST /phone/send-code, /phone/verify-code
POST /auth/register, /auth/login, /auth/check-phone
GET  /auth/verify-email/:token, POST /auth/resend-verification
POST /auth/forgot-password, /auth/reset-password
GET  /businesses                     → directorio (con promos)
GET  /businesses/:slug               → info + productos + categorías + unidades
GET  /map/businesses?lat&lng&in_range=1
GET  /geocode?q=, /cp/:code

# Cliente (autenticado)
GET  /me
CRUD /profile/addresses
POST /orders                         → valida horario + rango + calcula fee server-side
PUT  /orders/:id                     → modificar (solo si pending): recalcula fee, re-valida rango/horario
GET  /orders/mine, /orders/:id
POST /orders/:id/cancel              → solo si pending
POST /profile/become-driver          → genera deep link WhatsApp

# Admin de negocio (requireBusinessAdmin)
CRUD /admin/businesses/:id/products  (+ CSV import/export, quick edit)
CRUD /admin/businesses/:id/categories
GET  /admin/businesses/:id/units     → lista unidades globales (para seleccionar)
GET  /admin/businesses/:id/catalog   → catálogo global de plantillas
POST /admin/businesses/:id/products/import-from-catalog  { items: [{catalog_product_id, price}] } — selección individual, anti-duplicado por catalog_id
PUT  /admin/businesses/:id/brand     (logo/banner)
POST /admin/businesses/:id/ai/parse-catalog
GET  /admin/businesses/:id/orders    (solo lectura — confirmado)

# Repartidor (requireDriver)
GET  /driver/orders/available        → pending en su zona
POST /driver/orders/:id/accept       → atómico (§7.6)
POST /driver/orders/:id/release      → renunciar
POST /driver/orders/:id/delivered
GET  /driver/orders/history          → solo order_number + fecha
PUT  /driver/availability            → is_available + zona base

# Super admin (requireSuperAdmin; acciones sensibles con TOTP)
GET  /_super/users
POST /_super/users/:uid/promote      { totp }
POST /_super/users/:uid/businesses   { business_id, totp }
POST /_super/users/:uid/make-driver  { totp, base_lat, base_lng }
CRUD /_super/businesses
CRUD /_super/units                   → unidades globales
CRUD /_super/catalog                 → catálogo global de plantillas
GET  /_super/orders                  → todas
POST /_super/orders/:id/accept       → sin chequeo de rango, respeta driver_id
POST /_super/orders/:id/unfulfilled  { reason }
POST /_super/totp/setup, /_super/totp/verify

# SSE
GET  /events?token=JWT               → canales user/business/drivers/super
```

## 14. Plan de ejecución — checklist por fases

**Flujo de revisión por fase:**
1. Ejecuto las sub-fases y marco los checkboxes en este documento.
2. Al terminar la fase aviso con un resumen (archivos creados/modificados, decisiones, pendientes).
3. El usuario corre el **comando de commit preparado** (en el repo `ecomdelivery/` salvo que se indique otro).
4. El usuario da luz verde → arranco la siguiente fase.

> Los commits usan `[skip ci]` por defecto (regla del AGENTS.md). Lint (`npm run lint`, 0 warnings) y tests se piden permiso antes de ejecutar.

---

### Fase 0 — Scaffold

**Commit:** `feat: scaffold inicial — boot cluster, DB schema, middleware base [skip ci]`

- [x] 0.1 Estructura de carpetas (`backend/`, `frontend/`, `docs/`, `scripts/`), `package.json` backend y frontend, `.gitignore` propio, `git init` en `ecomdelivery/`, entrada en `.gitignore` de gs-ecom
- [x] 0.2 `backend/index.js` (cluster boot sin tenant) + `src/boot/worker.js` (Express, middlewares base, `GET /health`)
- [x] 0.3 `backend/db/init.sql` con todas las tablas del modelo §6 + `backend/db/setup.js` (idempotente, tracking en `schema_migrations`)
- [x] 0.4 `middleware/` (auth, errorHandler, rateLimiter) + `helpers/` (validate, distance)
- [x] 0.5 `.env.example` + `docker-compose.yml` mínimo (PG + backend) + README propio
- [x] 0.6 Seeds: presets `unit_definitions` + settings (`base_delivery_fee=10`, `fee_items_step=7`, `driver_notify_radius_km=0.5`)
- [x] **Revisión**: `GET /health` OK; tablas creadas en PG; estructura limpia

### Fase 1 — Auth

**Commit:** `feat(auth): registro OTP + login teléfono+password + JWT + wizard 4 pasos [skip ci]`

- [x] 1.1 `POST /phone/send-code` + `POST /phone/verify-code` (de gs-ecom, sin tenant, bug `verify()` corregido)
- [x] 1.2 `POST /auth/register` (phone_token + nombre + apellido + email + password) → crea usuario + envía verificación email
- [x] 1.3 `POST /auth/login` (teléfono + password) + `GET /me`
- [x] 1.4 `GET /auth/verify-email/:token` + `POST /auth/resend-verification`
- [x] 1.5 Frontend scaffolding: `App.jsx` (providers), `apiClient.js`, `AuthContext.jsx`, `index.css` con tokens `ate-*`, `config.js`
- [x] 1.6 Wizard de registro (teléfono → OTP → nombre → email/password → dirección saltable)
- [x] 1.7 Página Login + verificación de email
- [x] 1.8 `PrivateRoute` + `AdminRoute` + `DriverRoute` + `/cuenta` placeholder
- [x] **Revisión**: registrar usuario, login, ver `/cuenta`, verificar email — todo en navegador

### Fase 2 — Direcciones

**Commit:** `feat(addresses): CRUD direcciones con mapa Google + gate de dirección [skip ci]`

- [x] 2.1 Backend: CRUD `/profile/addresses` con `is_active`
- [x] 2.2 Copiar stack de mapa (`MapSection`, `AddressSearch`, `AddressFields`, `AddressWizard`, `addressService`, `geocoding.js`, `postalCode.js`, `distance.js`) y adaptar
- [x] 2.3 Página `/cuenta/direcciones`: lista + wizard de mapa
- [x] 2.4 Hook `useAddressGate`: sin dirección activa → wizard obligatorio para carrito/pedido
- [x] **Revisión**: agregar/editar/eliminar dirección con pin; gate bloquea sin dirección

### Fase 3 — Negocios (super admin)

**Commit:** `feat(businesses): CRUD negocios con mapa/horario + unidades globales + catálogo global [skip ci]`

- [x] 3.1 Backend: CRUD `/_super/businesses` + `GET /businesses/:slug` público
- [x] 3.2 Backend: `validateBusinessHours` adaptado + upload logo/banner (`helpers/images.js` con subDir por slug)
- [x] 3.3 Frontend: `/super/negocios` — tabla + alta con pin en mapa, horario, rango
- [x] 3.4 Frontend: `/super/units` — CRUD unidades globales (`UnitManagerModal`)
- [x] 3.5 Frontend: `/super/catalog` — CRUD catálogo global de plantillas
- [x] 3.6 Seeds: JSON de gs-ecom (abarrotes, frutas-verduras) → `catalog_products`
- [x] **Revisión**: alta de negocio completo; unidades con step; plantillas visibles

### Fase 4 — Catálogo de productos

**Commit:** `feat(catalog): productos por negocio + CSV + importación master catalog + IA + marca [skip ci]`

- [x] 4.1 Backend: CRUD productos/categorías por `business_id` + CSV import/export
- [x] 4.2 Backend: `POST .../products/import-from-catalog` (`seedFromCatalog` adaptado, anti-duplicado por `catalog_id`)
- [x] 4.3 Frontend: `ProductsPage` mobile (grid, quick edit precio/disponibilidad)
- [x] 4.4 Frontend: import/export CSV
- [x] 4.5 Frontend: `CatalogSelector` adaptado (explorar → seleccionar individuales → importar con precio)
- [x] 4.6 Frontend: catálogo con IA (`parse-catalog`, `extract-text`)
- [x] 4.7 Frontend: `/admin/marca` — logo, banner, descripción
- [x] **Revisión**: admin carga productos por las 4 vías; `/:slug` muestra marca (la página `/:slug` se construye en Fase 5)

### Fase 5 — Storefront público

**Commit:** `feat(storefront): home delivery + página /:slug + mapa con filtro de rango [skip ci]`

- [x] 5.1 Backend: `GET /businesses` (directorio con promos) + `GET /map/businesses?lat&lng&in_range=1`
- [x] 5.2 Frontend: home delivery — feed de negocios + promos destacadas
- [x] 5.3 Frontend: `/:slug` — banner, logo, promos, catálogo con selector de cantidad (step de unidad)
- [x] 5.4 Frontend: `/mapa` — pins de comercios + filtro "en mi rango"
- [x] **Revisión**: invitado navega todo sin login; filtro de mapa funciona

### Fase 6 — Carrito + Checkout

**Commit:** `feat(checkout): carrito por negocio + gates + fee server-side + órdenes cash [skip ci]`

- [x] 6.1 Backend: validación de rango + cálculo de fee server-side
- [x] 6.2 Frontend: `useCart` por negocio (respeta step) + gate invitado (popup mapa) + gate loggeado sin dirección
- [x] 6.3 Frontend: `CartReview` (items, cantidades, notas, total con envío)
- [x] 6.4 Frontend: `OrderSummary` (dirección, efectivo, confirmar)
- [x] 6.5 Backend: `POST /orders` (valida horario + rango + fee → `pending`)
- [x] 6.6 Frontend: `OrderConfirmationModal` con número de orden
- [x] **Revisión**: flujo completo de compra; mensaje exacto fuera de rango; 8 productos = $20 envío

### Fase 7 — Ciclo de orden

**Commit:** `feat(orders): ciclo de orden + modificación pending + no surtido + SSE [skip ci]`

- [x] 7.1 Backend: `GET /orders/mine`, `GET /orders/:id`, `POST /orders/:id/cancel` (solo pending)
- [x] 7.2 Backend: `PUT /orders/:id` modificar pending (recalcula fee, re-valida)
- [x] 7.3 Backend: `POST /_super/orders/:id/accept` + `POST /_super/orders/:id/unfulfilled`
- [x] 7.4 Backend: SSE — `order_created`, `order_status_changed`, `order_modified`; canales `super`, `business:<id>`, `user:<uid>`
- [x] 7.5 Frontend: `/mis-ordenes` — historial del cliente con estados
- [x] 7.6 Frontend: `/super/ordenes` — todas, aceptar, no surtido
- [x] 7.7 Frontend: banner "no surtido" para el cliente
- [x] **Revisión**: crear → modificar/cancelar → aceptar → entregar/no surtir; SSE llega

### Fase 8 — Repartidores

**Commit:** `feat(drivers): notificación por zona + aceptación atómica + renuncia + privacidad [skip ci]`

- [x] 8.1 Backend: `POST /profile/become-driver` (deep link WhatsApp) + `PUT /driver/availability` + `GET /driver/orders/available`
- [x] 8.2 Backend: `accept` atómico + `release` + `delivered` + `history` (solo número+fecha)
- [x] 8.3 Backend: SSE a repartidores en zona (haversine `drivers.base` vs dirección cliente)
- [x] 8.4 Frontend: `/repartidor/disponibles` — pedidos pending en zona
- [x] 8.5 Frontend: aceptar → detalle completo → entregar/renunciar
- [x] 8.6 Frontend: `/repartidor/historial` — solo número + fecha
- [x] **Revisión**: primero en aceptar gana; renuncia re-notifica; historial sin datos

### Fase 9 — Super admin (usuarios + TOTP)

**Commit:** `feat(super-admin): usuarios + TOTP + asignación de negocios y repartidores [skip ci]`

- [x] 9.1 Backend: `/_super/totp/setup` + `verify` + `promote` (con TOTP)
- [x] 9.2 Backend: `assign business` + `make-driver` (con TOTP)
- [x] 9.3 Frontend: `/super/usuarios` — tabla + acciones de rol
- [x] 9.4 Frontend: enrolamiento TOTP (QR + verificación)
- [x] **Revisión**: promoción exige TOTP; admin nuevo sin acceso hasta asignación

### Fase 10 — Notificaciones

**Commit:** `feat(notifications): email + WhatsApp en transiciones de orden [skip ci]`

- [x] 10.1 Email: confirmación de orden + cambios de estado
- [x] 10.2 WhatsApp: pedido nuevo (super admin + admins negocio) + confirmación cliente
- [x] 10.3 SSE consistente en modificar/cancelar
- [x] **Revisión**: cada transición notifica al actor correcto

### Fase 11 — Home de marca

**Commit:** `feat(brand-home): aytencargo.com con modal Apoya el Comercio Local + mapa México/Jalisco [skip ci]`

- [x] 11.1 Modal "Apoya el Comercio Local" + mapa SVG México con Jalisco resaltado (aparece en cada visita/recarga)
- [x] 11.2 Al cerrar: directorio de negocios → enlaces a `delivery.aytencargo.com/:slug`
- [x] **Revisión**: modal abre/cierra en cada visita; directorio enlaza

### Fase 12 — Deploy + CI

**Commit:** `feat(deploy): docker + nginx 2 dominios + CI + tests [skip ci]`

- [x] 12.1 Docker Compose completo (PG + backend + frontend/nginx)
- [x] 12.2 Nginx: server blocks `aytencargo.com` + `delivery.aytencargo.com`
- [x] 12.3 CI: GitHub Actions (lint + Jest backend, lint + build frontend)
- [x] 12.4 Tests: Jest + Supertest (auth, orders, accept atómico)
- [x] **Revisión**: `npm run lint` 0 warnings; tests pasan; dominios sirviendo

---

**Commit del plan (repo gs-ecom, una sola vez):** `docs(plans): plan ecomdelivery con checklist de ejecución por fases [skip ci]`

## 15. Puntos de revisión — RESUELTOS

| # | Punto | Resolución |
|---|---|---|
| P1 | Radio de notificación a repartidores | ✅ **0.5 km** default desde su zona base, configurable en `settings.driver_notify_radius_km` |
| P2 | Rango de entrega default por negocio | ✅ **0.5 km** default, editable por negocio (`delivery_max_distance_km`) |
| P3 | Conteo de "productos" para el fee | ✅ `CEIL(SUM(quantity))` — 2.5 kg cuenta como 2.5 |
| P4 | ¿Admin de negocio ve órdenes de su negocio? | ✅ Sí, en **solo lectura** |
| P5 | ¿El cliente puede cancelar? | ✅ Puede **cancelar o modificar** mientras esté `pending`; después de `accepted` solo super admin |
| P6 | ¿Cuántas direcciones por cliente? | ✅ Múltiples, con una `is_active` |
| P7 | ¿Modal de "Apoya el Comercio Local"? | ✅ Aparece **en cada visita/recarga** de `aytencargo.com` (sin recordar cierre) |

## 16. Riesgos y notas

- **Limpieza consciente al copiar**: gs-ecom tiene duplicados conocidos (`src/notifications/otp.js`, doble shape de `email_verifications`, bug en `phoneVerificationRepository.verify()`) — se escriben limpios, no se arrastran.
- **Sin Redis**: SSE entre workers y caché degradan silenciosamente (mismo comportamiento aceptado que gs-ecom).
- **Google Maps**: se reutiliza la misma API key/integración (`VITE_GOOGLE_MAPS_API_KEY` + proxy `/geocode` en backend).
- **Cada fase termina con `npm run lint` (0 warnings) + batería de tests**, pidiendo permiso al usuario antes de ejecutar ambos, y commit con `[skip ci]` solo cuando el usuario lo autorice.
