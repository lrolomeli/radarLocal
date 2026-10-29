# Plan: separar nivel y reputación del repartidor

## Contexto

El repartidor tenía un solo saldo llamado reputación que funcionaba como nivel: subía con
entregas y bajaba con rechazos. Se quiere separar dos conceptos:

- **Nivel:** experiencia por entregas, hasta 150, con insignias de prestigio.
- **Reputación:** promedio de calificaciones 1–5 de los clientes.

## Decisiones

- Nivel por puntos acumulados: `T(n) = 20n + 2n²`.
- Puntos por entrega: `estrellas × 4 × factor_tiempo`; sin calificación se asumen 5 estrellas.
- Factores de tiempo: ≤20 min 1.5, ≤35 min 1.25, ≤50 min 1, ≤70 min 0.75, >70 min 0.5.
- Rechazo/estancamiento: −20 puntos.
- Devolución fallida: −40 puntos y −0.5 de reputación.
- Devolución completada: +20 puntos.
- Calificación de cliente: 1–5 estrellas y comentario opcional; una por pedido.
- Al calificar después de entregar se ajustan los puntos de esa entrega.
- Repartidor sin calificaciones: “Nuevo”.
- Nivel y reputación no impiden recibir solicitudes.
- Insignias: Bronce 12–29, Plata 30–59, Oro 60–99, Platino 100–149, Leyenda 150.

## Modelo de datos

- `drivers.level`.
- `drivers.level_points`.
- `drivers.rating_sum`.
- `drivers.rating_count`.
- `drivers.reputation_penalty_count`.
- `drivers.rating_average` generado.
- `orders.driver_points_awarded` y `orders.driver_points_finalized`.
- Tabla `driver_ratings` con `order_id` único.

## Backend

- `driverLevelService`: sumar/restar puntos, calcular nivel y progreso.
- `driverRatingService`: calificar pedido, recalcular puntos de la entrega y agregados de reputación.
- `POST /api/orders/:id/rating`.
- `GET /driver/me` incluye `level_points`, `next_level_points` y `points_to_next_level`.
- Nivel y reputación no filtran ni bloquean solicitudes.

## Frontend

- Helper `driverLevel.js` con tope 150 y rangos.
- Componentes `DriverLevelBadge` y `DriverRatingSummary`.
- Historial combinado muestra nivel, insignia, reputación y entregas.
- Checkout muestra insignia + promedio + cantidad.
- Detalle del pedido entregado permite calificar al repartidor.
- Header muestra estrella y nivel con color del rango.
- Super admin muestra nivel, insignia y reputación.

## Pruebas

- Nivel y reputación cambian de forma independiente.
- Calificación única por pedido, solo dueño y pedido entregado.
- Rechazo baja nivel sin tocar reputación.
- Devolución fallida baja nivel y resta 0.5.
- Nivel máximo 150.
- Promedio de calificaciones y estado “Nuevo”.
- Lint, tests y build.

## Estado

Implementado en el árbol de trabajo, pendiente de commit.
