# Plan: horario del negocio en su página de productos

> **Estado:** Implementado — commit `c380516` (repo `ecomdelivery`).

## 1. Contexto

La página del negocio (`BusinessPage`) muestra si está abierto/cerrado, número de productos,
distancia y dirección, pero no el horario. Se quiere mostrar en los datos del negocio el
**horario del día** y un enlace "Ver horarios" que despliegue la semana completa.

El horario se guarda en `businesses.hours` como `{ enabled, schedules: [{ id, open, close }], dayScheduleIds: { <day>: <id|null> } }`
(editor en `frontend/src/components/hours/HoursEditor.jsx`). El endpoint público `getStorefront`
no exponía `hours`; el backend ya calcula `is_open` con `isWithinHours` usando `business.timezone`.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Comportamiento "ver más" | Expandir en línea (sin modal ni página nueva) |
| D2 | Sin horario configurado (`enabled=false`) | Ocultar la sección |
| D3 | Orden de la semana | Lunes → Domingo (igual que el editor) |
| D4 | "Hoy" | Calculado en el cliente con `Intl.DateTimeFormat` sobre `business.timezone` |
| D5 | Día sin horario | Mostrar "Cerrado" |

## 3. Cambios

- **Backend**: `storefrontService.getStorefront` incluye `hours: normalizeHours(business.hours)`.
- **Frontend**:
  - `utils/hours.js`: `WEEK_DAYS`, `todayDayKey(timezone)`, `daySchedule(hours, dayKey)`, `scheduleLabel(schedule)`.
  - `components/storefront/BusinessHours.jsx`: fila "Hoy: …" + botón "Ver horarios"/"Ocultar" con `aria-expanded` y lista semanal.
  - `BusinessPage.jsx`: monta `BusinessHours` tras los datos del negocio.
- **Docs**: `design-rules.md`, `file-inventory.md` y este plan.

## 4. Criterios de aceptación

- [ ] La página del negocio muestra "Hoy: {rango}" (o "Cerrado" si no tiene horario ese día).
- [ ] "Ver horarios" despliega/oculta la semana (Lunes → Domingo), marcando el día actual como "Hoy".
- [ ] Con `hours.enabled=false` no se muestra la sección.
- [ ] Se respeta el timezone del negocio para determinar "hoy".
- [ ] `npm run lint` (backend + frontend) y `npm run build` pasan.

## 5. Commits

- `c380516` — `feat(storefront): horario de hoy y semana en la página del negocio`.
