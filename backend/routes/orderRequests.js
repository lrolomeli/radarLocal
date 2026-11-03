import express from "express";
import { authenticate, requireNotSuspended } from "../middleware/auth.js";
import { orderRequestLimiter } from "../middleware/rateLimiter.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import orderRequestService from "../src/services/orderRequestService.js";

export default () => {
  const router = express.Router();

  router.post(
    "/order-requests",
    orderRequestLimiter,
    authenticate,
    requireNotSuspended,
    asyncHandler(async (req, res) => {
      const request = await orderRequestService.create(
        req.db,
        req.tx,
        req.user,
        req.body || {}
      );
      res.status(201).json(request);
    })
  );

  router.get(
    "/order-requests/mine",
    authenticate,
    asyncHandler(async (req, res) => {
      res.json(await orderRequestService.listMine(req.db, req.user));
    })
  );

  return router;
};
