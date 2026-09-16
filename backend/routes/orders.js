import express from "express";
import { authenticate, requireNotSuspended } from "../middleware/auth.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import orderService from "../src/services/orderService.js";

export default () => {
  const router = express.Router();

  router.post(
    "/orders/quote",
    authenticate,
    requireNotSuspended,
    asyncHandler(async (req, res) => {
      const quote = await orderService.quote(req.db, req.user, req.body);
      res.json(quote);
    })
  );

  router.post(
    "/orders",
    authenticate,
    requireNotSuspended,
    asyncHandler(async (req, res) => {
      const { order, business } = await orderService.create(req.db, req.tx, req.user, req.body);
      res.status(201).json({
        id: order.id,
        order_number: order.order_number,
        status: order.status,
        items_count: order.items_count,
        subtotal: Number(order.subtotal),
        delivery_fee: Number(order.delivery_fee),
        total: Number(order.total),
        payment_method: order.payment_method,
        created_at: order.created_at,
        business,
        items: order.items.map((item) => ({
          ...item,
          quantity: Number(item.quantity),
          price: Number(item.price),
          subtotal: Number(item.subtotal),
        })),
      });
    })
  );

  return router;
};
