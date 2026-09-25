# Roles y responsabilidades

> **Mantenimiento:** actualizar este documento cuando cambie un responsable, se contrate a
> alguien o se agregue un área. Debe reflejar en todo momento **quién trabaja en qué**.
> Documento vivo; ver `docs/plans/pending/estructura-socio.md` para el marco legal/económico.

## 1. Propósito

Tener el panorama completo de **quién es responsable de cada parte del negocio**, en qué
**fase** y con qué **KPIs**, para evitar duplicidades, huecos y decisiones sin dueño. Aplica
al **Fundador**, al **Socio comercial/operativo** y a las **contrataciones futuras**.

## 2. Fases

| Fase | Momento | Objetivo |
|---|---|---|
| **F0 — Pre-ingresos** | Aún no factura | Validar, lanzar y medir aporte del socio (earn-in) |
| **F1 — Post-ingresos** | Ya factura y sostiene costos | Ordenar operación y primeras contrataciones |
| **F2 — Escala** | Crecimiento rentable | Especializar equipos por área |

## 3. Roles

| Rol | Quién | Dedicación | Fase |
|---|---|---|---|
| **Fundador (F)** | Tú | Tiempo completo | F0–F2 |
| **Socio comercial/operativo (S)** | Socio | Medio tiempo | F0–F2 |
| **Vacantes (V)** | Por contratar | Según fase | F1–F2 |

---

## 4. Áreas y responsabilidades

Leyenda de responsable: **F** = Fundador · **S** = Socio · **V** = Vacante futura.

### 4.1 Producto & Ingeniería
- **Responsabilidades:** features de backend/frontend, modelo de datos, bugs, calidad, tests,
  releases.
- **Responsable:** F (F0–F2); se especializa con V en F2.
- **KPIs:** uptime, tiempo de entrega de features, bugs abiertos, cobertura de tests.
- **Fase:** F0–F2.

### 4.2 Infraestructura, Deploy & Seguridad
- **Responsabilidades:** servidores, Docker/nginx, CI, backups, dominios/correos, monitoreo,
  seguridad, rotación de secretos.
- **Responsable:** F.
- **KPIs:** disponibilidad, éxito de deploys, tiempo de restauración de backup, incidentes.
- **Fase:** F0–F2.

### 4.3 Operación de delivery
- **Responsabilidades:** flujo de pedidos, rutas y tiempos, incidencias, pedidos estancados,
  devoluciones/fraude, zona y cobertura.
- **Responsable:** F (F0); S apoya en campo; V coordinador en F2.
- **KPIs:** tiempo promedio de entrega, pedidos no surtidos, incidencias por 100 pedidos,
  entregas completadas.
- **Fase:** F0–F2.

### 4.4 Adquisición & gestión de repartidores
- **Responsabilidades:** reclutamiento, onboarding, entrenamiento (link WhatsApp), activación,
  retención, rendimiento y reputación del repartidor.
- **Responsable:** **S** (F0–F2); se apoya con V en F2.
- **KPIs:** repartidores activos/mes, CAC de repartidor, retención 30/90 días, nivel de
  reputación promedio.
- **Fase:** F0–F2.

### 4.5 Adquisición & gestión de comercios
- **Responsabilidades:** venta B2B, alta de negocios, catálogo inicial, seguimiento y soporte
  al negocio.
- **Responsable:** S (F0–F1); V ventas en F2.
- **KPIs:** comercios firmados/mes, comercios activos, ticket promedio, churn de comercios.
- **Fase:** F0–F2.

### 4.6 Marketing & alianzas
- **Responsabilidades:** marca, redes, campañas, alianzas estratégicas, posicionamiento local.
- **Responsable:** **S** (F0–F1); V marketing en F2.
- **KPIs:** alcance/impresiones, costo por adquisición (CAC de cliente), alianzas firmadas,
  crecimiento de usuarios.
- **Fase:** F0–F2.

### 4.7 Atención al cliente / soporte
- **Responsabilidades:** soporte a clientes, comercios y repartidores; resolución de disputas;
  fraude y devoluciones.
- **Responsable:** F y S (F0–F1); **V** agente de soporte en F1/F2.
- **KPIs:** tiempo de primera respuesta, resolución, satisfacción (CSAT), tickets/100 pedidos.
- **Fase:** F0–F2.

### 4.8 Finanzas & administración
- **Responsabilidades:** cobros y pagos, conciliación, contabilidad, impuestos, nómina/pagos a
  colaboradores, flujo de efectivo.
- **Responsable:** F (F0–F1); **V** contador/auxiliar en F1/F2 (externo o interno).
- **KPIs:** margen bruto, flujo de caja, cuentas por cobrar, cumplimiento fiscal (0 multas).
- **Fase:** F0–F2.

### 4.9 Legal & cumplimiento
- **Responsabilidades:** contratos (socio, comercios, repartidores), T&C y aviso de
  privacidad, protección de datos, permisos, propiedad intelectual.
- **Responsable:** F con **abogado externo** (F0–F2).
- **KPIs:** contratos vigentes al día, incidentes legales, cumplimiento de privacidad.
- **Fase:** F0–F2.

### 4.10 Datos & analítica
- **Responsabilidades:** KPIs del negocio, reputación, métricas de operación, reportes para
  decisiones.
- **Responsable:** F (F0–F1); V analista en F2.
- **KPIs:** tableros al día, decisiones sustentadas en datos, precisión de métricas.
- **Fase:** F0–F2.

### 4.11 Operación interna (super admin, settings, catálogo)
- **Responsabilidades:** super admin, comisión, unidades, catálogo global, configuraciones,
  gestión de usuarios/roles.
- **Responsable:** F; S con acceso limitado cuando se requiera.
- **KPIs:** configuraciones al día, errores de operación, tiempos de resolución interna.
- **Fase:** F0–F2.

### 4.12 Personas / RR.HH. y contratación
- **Responsabilidades:** definición de vacantes, reclutamiento, contratación, onboarding y
  cultura.
- **Responsable:** F (F0–F1); **V** RR.HH. en F2.
- **KPIs:** vacantes cubiertas a tiempo, rotación, costo de contratación.
- **Fase:** F1–F2.

---

## 5. Matriz RACI

**R** = Responsable (lo hace) · **A** = Aprueba (decide) · **C** = Consultado ·
**I** = Informado. En F0 el Fundador concentra la mayoría de las **A** (control mayoritario).

| Área | Fundador | Socio |
|---|---|---|
| Producto & Ingeniería | **A/R** | I |
| Infraestructura, Deploy & Seguridad | **A/R** | I |
| Operación de delivery | **A/R** | C |
| Adquisición & gestión de repartidores | **A** | **R** |
| Adquisición & gestión de comercios | **A** | **R** |
| Marketing & alianzas | **A** | **R** |
| Atención al cliente / soporte | **A** | **R** |
| Finanzas & administración | **A/R** | C |
| Legal & cumplimiento | **A/R** | I |
| Datos & analítica | **A/R** | C |
| Operación interna (super admin) | **A/R** | I |
| Personas / RR.HH. y contratación | **A/R** | C |

> El Socio **no administra** ni decide en F0; su participación es operativa/comercial. En F1,
> si se constituye la S.A.S., se ajusta conforme a `docs/legal/borrador-acuerdo-socios-sas.md`.

---

## 6. Plan de contratación futura

> Alimenta el objetivo de **generación de empleo** conforme el proyecto crece. Nada se contrata
> en F0: el socio entra por resultados y los repartidores operan como colaboradores/prestadores.

| Fase | Vacante | Tipo | Área |
|---|---|---|---|
| F1 | Agente de soporte (customer care) | Parcial | 4.7 |
| F1 | Auxiliar administrativo / contador | Parcial / externo | 4.8 |
| F1 | Community / onboarding de repartidores | Parcial / temporal | 4.4 |
| F2 | Ingeniero de producto | Tiempo completo | 4.1 |
| F2 | Coordinador de logística / operaciones | Tiempo completo | 4.3 |
| F2 | Ejecutivo de ventas B2B | Tiempo completo | 4.5 |
| F2 | Marketing / contenidos | Tiempo completo | 4.6 |
| F2 | Analista de datos | Medio tiempo | 4.10 |
| F2 | RR.HH. / contratación | Medio tiempo | 4.12 |

**Regla:** contratar solo cuando la vacante sea **autofinanciable** por los ingresos de su
área, o cuando su ausencia sea un cuello de botella comprobado.

---

## 7. Registro de cambios

| Fecha | Cambio | Responsable |
|---|---|---|
| `[AAAA-MM-DD]` | Creación del documento (F0). | Fundador |
