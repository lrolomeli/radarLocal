import { ConflictError, ForbiddenError, ValidationError } from "../errors/AppError.js";
import orderRepo from "../repositories/orderRepository.js";
import { deliveryMinutes, deliveryPoints } from "../../helpers/driverReputation.js";
import { awardLevelPoints } from "./driverLevelService.js";
import driverRepo from "../repositories/driverRepository.js";

const toNum = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
};

async function rateOrder(db, tx, user, orderId, payload = {}) {
  const id = parseInt(orderId, 10);
  if (!id) throw new ValidationError("Pedido inválido", "invalid_order");

  const order = await orderRepo.findById(db, id);
  if (!order) throw new ForbiddenError("No puedes calificar este pedido", "order_not_rateable");
  if (order.user_id !== user.uid) {
    throw new ForbiddenError("No puedes calificar este pedido", "order_not_rateable");
  }
  if (order.status !== "delivered" || !order.driver_id) {
    throw new ForbiddenError("Solo puedes calificar entregas completadas", "order_not_delivered");
  }

  const rating = Number(payload.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ValidationError("La calificación debe ser de 1 a 5 estrellas", "invalid_rating");
  }
  const comment = payload.comment ? String(payload.comment).trim().slice(0, 500) : null;

  const result = await tx(async (q) => {
    const { rows } = await q(
      `INSERT INTO driver_ratings (order_id, driver_id, customer_id, rating, comment)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (order_id) DO NOTHING
       RETURNING *`,
      [order.id, order.driver_id, user.uid, rating, comment]
    );
    if (!rows.length) {
      throw new ConflictError("Este pedido ya fue calificado", "already_rated");
    }
    const { rows: updated } = await q(
      `UPDATE drivers
       SET rating_sum = rating_sum + $1, rating_count = rating_count + 1
       WHERE user_id = $2
       RETURNING rating_average, rating_count`,
      [rating, order.driver_id]
    );

    let levelProgress = null;
    const provisional = Number(order.driver_points_awarded) || 0;
    if (provisional > 0 && order.driver_points_finalized !== true) {
      const finalPoints =
        deliveryPoints({
          stars: rating,
          minutes: deliveryMinutes(order),
        }) + (Number(order.driver_wait_bonus_points) || 0);
      const delta = finalPoints - provisional;
      levelProgress = await awardLevelPoints(q, order.driver_id, delta);
      await orderRepo.setDriverPoints(q, order.id, { points: finalPoints, finalized: true });
    }

    return {
      rating: rows[0].rating,
      comment: rows[0].comment,
      driver_rating_average: toNum(updated[0]?.rating_average),
      driver_rating_count: Number(updated[0]?.rating_count) || 0,
      level_progress: levelProgress,
    };
  });
  return result;
}

async function applyFailedReturnPenalty(db, uid) {
  const { rows } = await db(
    `UPDATE drivers
     SET reputation_penalty_count = reputation_penalty_count + 1
     WHERE user_id = $1
     RETURNING rating_average, rating_count, reputation_penalty_count`,
    [uid]
  );
  if (!rows.length) return null;
  return {
    driver_rating_average: toNum(rows[0].rating_average),
    driver_rating_count: Number(rows[0].rating_count) || 0,
    reputation_penalty_count: Number(rows[0].reputation_penalty_count) || 0,
  };
}

async function getDriverRating(db, uid) {
  const driver = await driverRepo.findByUserId(db, uid);
  if (!driver) return null;
  return {
    driver_rating_average: toNum(driver.rating_average),
    driver_rating_count: Number(driver.rating_count) || 0,
  };
}

export { rateOrder, applyFailedReturnPenalty, getDriverRating };
export default { rateOrder, applyFailedReturnPenalty, getDriverRating };
