# Plan: Estructura de sociedad con un socio comercial

> **Estado:** Pendiente (borrador de estrategia; requiere validación legal/contable).

## 1. Contexto

El proyecto necesita crecer en adquisición de repartidores, marketing y alianzas. El
fundador quiere incorporar a un **socio comercial/operativo** para cubrir esas áreas, pero
quiere proteger la propiedad y el control del proyecto.

Restricciones actuales del proyecto:

- **Pre-ingresos:** aún no factura, por lo que **no hay dinero para pagar un salario**.
- **El capital lo aporta solo el fundador.**
- Perfil del socio: **medio tiempo**, orientado a **ventas/comercial + operaciones**.
- Fundador quiere **control mayoritario** y protegerse con **recompra obligatoria**.
- Compensación del socio: **mixta y "según su aporte"** (sin definir todavía).
- Jurisdicción: **México**. Titular previsto: **AYTENCARGO** (persona moral, Guadalajara,
  Jalisco; aún sin constituir — ver `docs/plans/pending/terminos-condiciones.md`).

> **Advertencia:** este documento es una guía de estructura de negocio, **no asesoría
> legal ni fiscal**. Antes de firmar, validar con abogado mercantil y contador en México.

## 2. Objetivo y alcance

Definir **cómo dividir el trabajo** con el socio y **qué figura/contrato** usar, mediante
un esquema por fases que evite ceder propiedad antes de medir su aporte real. Incluye los
borradores de contrato de cada fase (ver entregables).

## 3. Razonamiento (por qué por fases)

En pre-ingresos no se puede pagar salario y no conviene dar equity por trabajo no medido.
El esquema **earn-in** resuelve ambos:

- **Fase 0 (el "noviazgo"):** colaboración **sin propiedad**. El socio recibe **% de las
  utilidades de la línea que él genera** (comisión / asociación en participación). No es
  accionista, no manda, no tiene parte de la empresa. Dura 3–6 meses y sirve para medir su
  aporte. Si no funciona, se termina el contrato: no hay nada que devolver.
- **Fase 1 (el "matrimonio"):** al cumplir metas, se constituye **S.A.S.** y el socio pasa
  a ser **dueño minoritario** (rango sugerido 10–30% según aporte), con **vesting**, 
  **recompra obligatoria** de lo no ganado, no competencia y no venta a terceros. El
  fundador conserva la mayoría y el control.

En resumen: **Fase 0 = colaborador pagado por resultados. Fase 1 = socio minoritario con
reglas de salida.**

## 4. Comparación de figuras legales (México)

| Figura | Qué es | Control del fundador | Riesgo | Reversible | Formalidad |
|---|---|---|---|---|---|
| Prestación de servicios | Contrato civil/mercantil por entregables u horas | Total | Bajo | Alta | Baja (CFDI) |
| Comisión mercantil (Cód. Comercio) | Pago de % por venta/repartidor/aliado traído | Total | Bajo | Alta | Baja |
| Asociación en Participación (LGSM 252-259) | Recibe % de utilidades de una línea, **sin ser socio ni controlar** | Total | Bajo-Medio | Media | Baja, privada (sin registro) |
| S.A.S. con equity minoritario (LGSM 260-273) | Accionista real de un % | Mayoritario | Medio | Baja | Constitución en línea, bajo costo |
| S.A. de C.V. | Sociedad más rígida | Mayoritario | Medio | Baja | Notario, más costosa |

**Recomendación:** **Asociación en Participación + comisión mercantil** para Fase 0 y
**S.A.S. + acuerdo de accionistas** para Fase 1.

## 5. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Jurisdicción | México |
| D2 | Modelo | Por fases (earn-in): Fase 0 sin propiedad → Fase 1 con equity minoritario |
| D3 | Fase 0 | Asociación en Participación + comisión mercantil; % de utilidad de la línea que él genera |
| D4 | Fase 1 | S.A.S. con el socio como minoritario; fundador conserva mayoría y control |
| D5 | Duración Fase 0 | 3–6 meses, a definir con KPIs |
| D6 | Protección de salida | Vesting con cliff + **recompra obligatoria** a fórmula pactada |
| D7 | Control | Fundador mayoritario con decisión final / veto |
| D8 | Compensación | Variable (comisión / % utilidad) en Fase 0; equity "según aporte" en Fase 1 |
| D9 | Capital | Solo el fundador |
| D10 | Áreas del socio | Adquisición de repartidores + marketing/alianzas |
| D11 | Exclusividad/no competencia | Sí, pactada (12–24 meses post-salida) |
| D12 | Propiedad intelectual | Todo lo creado pertenece a AYTENCARGO / al fundador |

## 6. División de trabajo

> **Detalle completo:** la lista exhaustiva de áreas, responsabilidades, KPIs, matriz RACI y
> plan de contratación futura vive en `docs/legal/responsabilidades.md`.

| Área | Fundador | Socio |
|---|---|---|
| Producto / tecnología | ✅ | — |
| Capital y finanzas | ✅ | — |
| Decisión final / veto | ✅ | — |
| Adquisición de repartidores | — | ✅ |
| Marketing y alianzas | — | ✅ |

KPIs sugeridos (para que "según su aporte" tenga números, no sensaciones):

- Número de **repartidores activos** por mes.
- Número de **alianzas/comercios firmados**.
- **CAC** y **retención** de repartidores.
- Ingresos atribuibles a la línea que él genera (base del % en Fase 0).

## 7. Entregables

| Archivo | Descripción |
|---|---|
| `docs/plans/pending/estructura-socio.md` | Este plan (contexto, figuras, fases, KPIs). |
| `docs/legal/borrador-asociacion-participacion.md` | Borrador de contrato **Fase 0** (A en P + comisión). |
| `docs/legal/borrador-acuerdo-socios-sas.md` | Borrador **Fase 1** (S.A.S., vesting, recompra obligatoria, no competencia). |
| `docs/legal/responsabilidades.md` | Roles, áreas, KPIs, matriz RACI y plan de contratación futura. |

## 8. Criterios de aceptación

- [ ] Existe el plan con contexto, figuras comparadas, fases, KPIs y división de trabajo.
- [ ] Existen los dos borradores de contrato (Fase 0 y Fase 1) con cláusulas esenciales.
- [ ] Ambos borradores incluyen aviso de que **no son asesoría legal** y requieren revisión
      de abogado mercantil y contador.
- [ ] `AGENTS.md` y `docs/plans/README.md` referencian los nuevos documentos.
- [ ] `npm run lint` no aplica (solo documentación).

## 9. Riesgos y notas

- **Riesgo de equity prematuro:** dar acciones antes de medir el aporte. Mitigado con Fase 0.
- **Riesgo fiscal/laboral:** pagos recurrentes pueden reclasificarse como relación laboral
  (IMSS). Validar con contador (RESICO / CFDI vs. nómina).
- **Riesgo de desalineación:** "según su aporte" sin KPIs escritos. Mitigado con métricas.
- **Riesgo de salida abrupta:** mitigado con vesting + recompra obligatoria + no competencia.
- La **recompra obligatoria solo aplica en Fase 1** (cuando ya hay equity). En Fase 0 no hay
  nada que recomprar; solo se termina el contrato.

## 10. Próximos pasos

1. Validar el esquema con **abogado mercantil** (A en P, S.A.S., acuerdo de accionistas) y
   **contador** (RESICO/CFDI vs. IMSS).
2. Definir KPIs y regla de equity de Fase 1.
3. Firmar Fase 0 y dejar el borrador de Fase 1 listo para cuando se cumplan las metas.
