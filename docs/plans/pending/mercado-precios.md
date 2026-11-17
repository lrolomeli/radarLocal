# Plan: Mercado — bitácora de compras de usuarios

> **Estado:** Implementado en código — branch `feat/social-network`. Pendiente verificación manual en navegador y commit.
>
> **Relación:** módulo separado de `social-network.md`. Comparte `users`, `businesses/places`,
> `explorer_events` y `notifications`, pero tiene su propia sección y reglas.

## 1. Contexto

Aytencargo tendrá dos módulos separados:

| Módulo | Dueño | Propósito |
|---|---|---|
| **Negocios** | Negocios | Perfil, catálogo, pedidos, reseñas |
| **Mercado** | Usuarios | Registrar compras y, a futuro, comparar precios |

El Mercado es la **red de los usuarios**. Los negocios no participan como entidad: no tienen
perfil, no publican precios, no responden, no editan y no pagan por aparecer. Son el **tema** del
que hablan los usuarios.

En v1 el Mercado **no compara precios todavía**. Solo junta información limpia y pública para que,
cuando haya volumen, se puedan agrupar productos y construir estadísticas.

## 2. Decisiones

| # | Punto | Decisión |
|---|---|---|
| D1 | Participación | Solo usuarios. Los negocios entran como usuarios normales, sin privilegios |
| D2 | Registro | **Público** por defecto |
| D3 | Negocios seleccionables | Solo negocios/lugares **existentes**; no se crean lugares desde Mercado |
| D4 | Producto | Texto libre; **sin código de barras, sin catálogo canónico y sin link al producto del negocio** |
| D5 | Normalización | Guardar `product_name` y `product_key` normalizado para agrupar en el futuro |
| D6 | Autocompletado | Sugerencias globales a partir de registros previos |
| D7 | Fecha | Hoy por defecto, editable |
| D8 | Conteo por negocio | “X compras registradas” y “última compra” |
| D9 | Estadísticas | **No en v1**; solo datos crudos. Agregados en v2 |
| D10 | Candado | Registrar requiere perfil verificado: teléfono, perfil completo, 7 días y 0 strikes |
| D11 | Límites | 20 registros/día por cuenta y bloqueo de duplicados |
| D12 | Foto y check-in | Opcionales; foto se implementa en una fase posterior |
| D13 | Sello de la Comunidad | Prestigio y visibilidad en Negocios; se calcula cuando existan estadísticas |
| D14 | Voz del negocio | Solo en Negocios; en Mercado no tiene voz ni edición |
| D15 | Anonimato | Opción por compra (`is_anonymous`); por defecto se muestra el usuario |

## 3. Modelo de datos

### 3.1 `market_purchases`

| Columna | Tipo | Uso |
|---|---|---|
| `id` | `SERIAL` | PK |
| `user_id` | `VARCHAR` FK `users(uid)` | Quién registró |
| `business_id` | `INTEGER` FK `businesses(id)` | Negocio/lugar existente |
| `product_name` | `VARCHAR(160)` | Texto libre que escribió el usuario |
| `product_key` | `VARCHAR(160)` | Normalizado para agrupar después |
| `category` | `VARCHAR(60)` | Opcional; lista fija |
| `price` | `NUMERIC(10,2)` | Precio pagado |
| `currency` | `VARCHAR(3)` default `MXN` | Moneda |
| `quantity` | `NUMERIC(10,3)` | Opcional |
| `unit` | `VARCHAR(20)` | Opcional (`pieza`, `ml`, `kg`, etc.) |
| `purchased_at` | `TIMESTAMPTZ` | Fecha de compra (editable) |
| `notes` | `TEXT` | Opcional |
| `photo_url` | `VARCHAR` | Reservado para fase posterior |
| `latitude` / `longitude` | `NUMERIC(9,6)` | Check-in opcional |
| `checkin_distance_m` | `INTEGER` | Distancia al negocio al registrar |
| `is_anonymous` | `BOOLEAN` default `false` | Ocultar el usuario en el feed |
| `status` | `VARCHAR(20)` default `active` | `active`, `hidden`, `flagged` |
| `created_at` | `TIMESTAMPTZ` default `now()` | Auditoría |

Índices:

- `(user_id, created_at DESC)`.
- `(business_id, purchased_at DESC)`.
- `(product_key)`.
- `(status, created_at DESC)`.

### 3.2 `market_purchase_reports`

| Columna | Uso |
|---|---|
| `id` | PK |
| `purchase_id` | FK `market_purchases` |
| `reporter_user_id` | FK `users` |
| `reason` | Motivo |
| `status` | `open`, `reviewed`, `dismissed` |
| `created_at` | Auditoría |

### 3.3 Categorías fijas

`bebidas`, `lacteos`, `despensa`, `frutas-verduras`, `carnes`, `panaderia`, `snacks`,
`limpieza`, `cuidado-personal`, `otros`.

## 4. Backend

### 4.1 Endpoints

| Endpoint | Uso |
|---|---|
| `GET /api/market/purchases` | Feed público paginado |
| `GET /api/market/purchases/me` | Historial propio |
| `POST /api/market/purchases` | Registrar compra (perfil verificado) |
| `POST /api/market/purchases/:id/report` | Reportar un registro |
| `GET /api/market/businesses` | Buscar negocios existentes para el selector |
| `GET /api/market/businesses/:id/purchases` | Compras recientes del negocio |
| `GET /api/market/businesses/:id/stats` | Conteo, últimos compradores y última compra |
| `GET /api/market/products/suggest` | Autocompletado por `product_key` |
| `GET /api/market/categories` | Lista fija de categorías |

### 4.2 Reglas de creación

- Autenticación obligatoria.
- **Perfil verificado:**
  - `phone_verified = true`.
  - Nombre y apellido completos.
  - Cuenta con 7+ días.
  - `strikes = 0`.
- Negocio existente y público (`active = true`, `profile_status IN ('community','active')`).
- `price > 0`.
- `purchased_at` no futuro (margen de 1 día) y no mayor a 1 año.
- **20 registros por día** por cuenta.
- **Duplicado bloqueado:** mismo usuario + negocio + `product_key` + precio en el mismo día.
- `product_key = normalizar(product_name)`.
- Si hay `latitude`/`longitude`, calcular `checkin_distance_m` con Haversine.
- Guardar pública por defecto; `is_anonymous` opcional.

### 4.3 Feed público

- Orden: `created_at DESC`.
- Incluye: producto, precio, moneda, fecha, negocio, usuario (o “Anónimo”), categoría.
- Paginación `limit` (máx. 50) y `offset`.
- Solo `status = 'active'`.

### 4.4 Historial propio

- Incluye también registros ocultos.
- Orden: `purchased_at DESC`.

### 4.5 Conteo por negocio

- `purchases_count`, `contributors_count`, `last_purchase_at`.
- No se muestran precios agregados en v1.

## 5. Frontend

### 5.1 Sección “Mercado”

- Nueva entrada en el menú/drawer.
- `/mercado` — feed público y CTA “Registrar compra”.
- `/mercado/registrar` — formulario.
- `/mercado/mis-compras` — historial propio.

### 5.2 Formulario

- Selector de negocio con búsqueda (solo existentes).
- Producto con autocompletado.
- Precio.
- Fecha (hoy por defecto).
- Categoría opcional.
- Cantidad/unidad opcionales.
- Nota opcional.
- “Registrar como anónimo”.
- Check-in opcional (si el navegador lo permite).

### 5.3 Feed

- Card: “@usuario compró **Coca-Cola 600 ml** en **Tiendita Doña Mary** por **$10**”.
- Fecha relativa, categoría y badge de verificado.
- Botón de reportar.
- Si es anónimo: “Un usuario compró…”.

### 5.4 Negocio

- En `BusinessPage`, sección “Mercado”: conteo de compras, última compra y enlace al feed
  filtrado por negocio.
- Sin precios agregados todavía.

## 6. Fases

### v1 — Bitácora (este plan)

- Migración, endpoints, formulario, feed, historial, autocompletado, conteo y reportes.
- Sin estadísticas ni comparador.

### v2 — Normalización y primeras estadísticas

- Agrupar `product_key` equivalentes.
- Mediana, rango, muestra y confianza por producto/negocio.
- Historial de precios.

### v3 — Comparador y Sello

- Costo total = precio + (minutos × valor del minuto).
- Frontera de conveniencia.
- Índice de la Comunidad y Sello.
- Visibilidad en Negocios.

### v4 — Canasta y alertas

- Mi canasta, presupuesto, ahorro estimado, inflación personal.
- Alertas de precio.

## 7. Pruebas

### Backend

- Crear compra con perfil verificado.
- 403 sin teléfono verificado, perfil incompleto, cuenta nueva o con strikes.
- 400 con negocio inexistente/no público.
- 400 con precio inválido o fecha futura.
- 20 registros/día y duplicado bloqueado.
- Feed público, historial propio, conteo y autocompletado.
- Anonimato.
- Reporte de compra.

### Frontend

- Feed y formulario.
- Selector de negocio.
- Autocompletado.
- Historial propio.
- Conteo en la página del negocio.
- Accesibilidad AA y navegación por teclado.

## 8. Criterios de aceptación

- [x] El Mercado aparece como sección separada.
- [x] Solo usuarios con perfil verificado pueden registrar compras.
- [x] Solo se pueden seleccionar negocios existentes.
- [x] El producto es texto libre con autocompletado; no hay catálogo ni barcode.
- [x] El registro es público y se puede marcar como anónimo.
- [x] La fecha es hoy por defecto y editable.
- [x] El feed muestra las compras recientes.
- [x] El negocio muestra “X compras registradas” y última compra.
- [x] No hay estadísticas ni comparador en v1.
- [x] Lint, tests y build pasan.

## 9. Riesgos

1. **Datos ruidosos:** texto libre sin catálogo. Mitigación: `product_key`, autocompletado y
   normalización posterior.
2. **Spam o difamación:** registro público. Mitigación: perfil verificado, límites, reportes,
   moderación y strikes.
3. **Privacidad:** hábitos de consumo públicos. Mitigación: opción de anónimo por compra.
4. **Cold start:** pocos datos al inicio. Es intencional: v1 solo junta información.
5. **Expectativa de comparador:** dejar claro en la UI que v1 es una bitácora, no un comparador.

## 10. Fuera de alcance (v1)

- Códigos de barras.
- Catálogo canónico de productos.
- Link al producto del negocio.
- Precios oficiales de negocios.
- Estadísticas, gráficas, ranking y Sello.
- Comparador precio/tiempo.
- Canasta, presupuesto y alertas.
- Fotos de ticket (se reserva `photo_url`).
- Participación de negocios como entidad.
