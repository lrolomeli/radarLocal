# Plan: inteligencia de negocio — rentabilidad, crecimiento y valor de mercado

> **Estado:** Implementado — commit `87720e7` (repo `ecomdelivery`).

## 1. Contexto

La plataforma ya registra pedidos con snapshots financieros (`subtotal`, `commission_amount`,
`business_commission_amount`, `discount_amount`, etc.), pero no existe una capa que responda:

- ¿El emprendimiento es rentable y cómo está creciendo?
- ¿Qué información valiosa dejan las ventas (productos, demanda, retención, márgenes)?
- ¿Cuánto vende cada negocio por WhatsApp u otros canales fuera de la app?
- ¿Qué valor tiene la aplicación para el mercado (ROI por negocio, unit economics, valoración)?

Además, el super admin no puede registrar ventas externas ni comparar canales.

## 2. Alcance y decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Audiencia | Solo super admin (`/api/_super/*` y panel `/super`). |
| D2 | Ventas externas | Captura manual + importación CSV. Canal default `whatsapp`. |
| D3 | Negocio de la venta | Opcional: puede quedar sin negocio asociado. |
| D4 | Costos | Solo costo de venta por venta externa. **No** hay libro de gastos operativos: se calcula margen bruto/contribución, no utilidad neta. |
| D5 | Valoración | Rango por múltiplos configurables sobre ingreso anualizado y GMV anualizado, con supuestos visibles y disclaimer. |
| D6 | Periodo | Histórico completo; filtros `from`/`to`/`business_id`; default últimos 30 días. |
| D7 | Insights | Reglas deterministas calculadas en backend (no IA generativa). |
| D8 | Gráficas | SVG/CSS sin dependencias nuevas. |
| D9 | Ingresos de plataforma | `commission_amount + business_commission_amount` de pedidos `delivered` (devengado). Se muestra también cobrado de comisiones de negocio. |
| D10 | Ventas externas | Se suman a “ventas totales”, nunca al ingreso de plataforma. |

## 3. Modelo de datos

Migración `backend/db/migrations/business-intelligence.sql`:

- Tabla `external_sales`: `id`, `business_id` (nullable), `channel`, `sale_date`, `amount`, `cost`,
  `items_count`, `customer_name`, `customer_phone`, `description`, `notes`, `reference`, `source`
  (`manual`/`csv`), `created_by`, `created_at`, `updated_at`.
- Índices: `external_sales(sale_date desc)`, `external_sales(business_id, sale_date)`,
  `orders(delivered_at) WHERE status='delivered'`, `orders(business_id, delivered_at)`,
  `orders(status, created_at)`, `order_products(product_id)`.
- Settings: `valuation_revenue_multiple_low` (2), `valuation_revenue_multiple_high` (6),
  `valuation_gmv_multiple_low` (0.3), `valuation_gmv_multiple_high` (1).

## 4. Definiciones de métricas

- **Ventas app (GMV productos)** = `SUM(orders.subtotal)` con `status='delivered'`.
- **Cobrado app** = `SUM(orders.total)` con `status='delivered'`.
- **Ventas externas** = `SUM(external_sales.amount)`.
- **Ventas totales** = ventas app + ventas externas.
- **Ingreso plataforma** = `SUM(commission_amount + business_commission_amount)`.
- **Subsidio** = `SUM(discount_amount)`.
- **Margen de contribución** = ingreso plataforma − subsidio.
- **Margen bruto externo** = ventas externas − costo.
- **Take rate** = ingreso plataforma / ventas app.
- **Ticket promedio** = ventas app / pedidos entregados.
- **Crecimiento** = variación % contra el periodo anterior de igual duración.
- **Retención**: clientes con pedidos entregados; nuevos vs recurrentes; recompra; cohortes mensuales.
- **LTV proxy** = ticket promedio × frecuencia anualizada × take rate.
- **Valoración** = rango entre ingreso anualizado × múltiplo de ingreso y GMV anualizado × múltiplo de GMV.

Zona horaria para horas/días: `America/Mexico_City`.

## 5. Backend

### Repositorios

- `src/repositories/analyticsRepository.js`: totales, series, productos, demanda, zonas, pedidos
  perdidos, retención/cohortes, ROI por negocio y comparación con periodo anterior.
- `src/repositories/externalSalesRepository.js`: CRUD, listado paginado con filtros, resumen e
  inserción masiva transaccional.

### Servicios

- `src/services/analyticsService.js`: valida filtros, ejecuta consultas en paralelo, calcula derivados,
  arma insights y valoración.
- `src/services/analyticsInsights.js`: reglas deterministas de insights.
- `src/services/externalSalesService.js`: validación, resolución de negocio por slug/nombre, parseo CSV
  (`csv-parse/sync`), preview y commit transaccional.
- `helpers/analytics.js`: parseo de fechas, filtros y granularidad.

### Rutas (montadas en `routes/super/index.js`)

```
GET    /api/_super/analytics/overview?from&to&business_id
GET    /api/_super/analytics/growth?...
GET    /api/_super/analytics/operations?...
GET    /api/_super/analytics/businesses?...
GET    /api/_super/analytics/valuation?...
GET    /api/_super/external-sales?from&to&business_id&channel&q&limit&offset
POST   /api/_super/external-sales
PUT    /api/_super/external-sales/:id
DELETE /api/_super/external-sales/:id
POST   /api/_super/external-sales/import   (multipart; dry_run)
```

### CSV

```csv
fecha,negocio,canal,monto,costo,descripcion,cliente,telefono,notas,referencia
```

- `fecha` (YYYY-MM-DD) y `monto > 0` obligatorios; `costo >= 0`.
- `negocio` opcional (slug o nombre exacto); si no existe, error de fila.
- `canal` opcional, default `whatsapp`; valores `whatsapp`, `phone`, `instagram`, `facebook`, `other`.
- Máximo 5,000 filas / 5 MB. `dry_run=1` devuelve `{ valid, errors }` sin insertar. El commit es todo o nada.

## 6. Frontend

- Grupo **Inteligencia** en `SuperSidebar`: `Rentabilidad` (`/super/inteligencia`) y
  `Ventas externas` (`/super/ventas-externas`).
- `pages/super/IntelligencePage.jsx` con tabs: Resumen, Crecimiento, Operación, Negocios, Valor.
- `pages/super/ExternalSalesPage.jsx`: resumen, filtros, tabla, alta/edición manual e importación CSV
  con preview y errores por fila.
- Componentes: `PeriodFilter`, `KpiCard`, `TrendChart` (SVG), `InsightCard`,
  `ExternalSaleFormModal`, `CsvImportModal`.
- Servicios: `superAnalyticsService.js`, `superExternalSalesService.js`.
- `uploadFile`/`uploadFiles` agregan `X-Super-Key` en rutas `/_super`.
- Rutas en `App.jsx` y accesos rápidos en `DashboardPage`.

## 7. Insights

- Crecimiento/caída vs periodo anterior.
- Concentración de productos (top 3 > 50%).
- Horas/días pico.
- Negocios sin ventas 30/60 días o en caída.
- Take rate bajo o modo `driver_risk` sin comisión en pedidos Aytencargo.
- Peso de ventas externas sobre el total.
- Margen externo negativo o bajo.
- Recompra baja o pedidos perdidos altos.
- Calidad de datos: ventas externas sin negocio o sin costo.

Cada insight incluye severidad, título, detalle y acción.

## 8. Pruebas

- Unitarias: fórmulas de métricas, insights y parser CSV.
- Integración: auth 403, filtros, estados `delivered` vs perdidos, ventas externas fuera del ingreso
  de plataforma, ROI por negocio, CRUD e importación preview/commit.
- Frontend: lint + build + pruebas existentes.

## 9. Criterios de aceptación

- [ ] Alta/edición/eliminación manual de ventas externas.
- [ ] Importación CSV con preview y errores por fila.
- [ ] Ventas externas asociadas opcionalmente a un negocio.
- [ ] Ventas externas no inflan el ingreso de plataforma.
- [ ] KPIs, crecimiento, márgenes y take rate con filtros de periodo/negocio.
- [ ] Productos/ticket, demanda por hora/día/zona, retención/cohortes y ROI por negocio.
- [ ] Insights accionables generados de datos.
- [ ] Valoración con rango, supuestos editables y disclaimer.
- [ ] Solo super admin; mutaciones con `X-Super-Key`.
- [ ] Lint 0 warnings, tests backend y build frontend pasan.
- [ ] Documentación actualizada.
