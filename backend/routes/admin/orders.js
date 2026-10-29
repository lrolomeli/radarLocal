import express from "express";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import orderService from "../../src/services/orderService.js";
import { advanceStoreOrder } from "../../src/services/storeFulfillmentService.js";
import orderRepo from "../../src/repositories/orderRepository.js";

export default () => {
  const router = express.Router();

  router.get(
    "/businesses/:id/orders",
    asyncHandler(async (req, res) => {
      const rows = await orderRepo.findAll(req.db, {
        status: req.query.status || undefined,
        businessId: req.businessId,
      });
      res.json(rows.map(orderService.serializeOrder));
    })
  );

  router.get(
    "/businesses/:id/orders/pending-store-count",
    asyncHandler(async (req, res) => {
      const count = await orderRepo.countForBusiness(req.db, req.businessId, {
        status: "pending",
        fulfillmentChannels: ["store", "pickup"],
      });
      res.json({ count });
    })
  );

  router.post(
    "/businesses/:id/orders/:orderId/status",
    asyncHandler(async (req, res) => {
      const order = await advanceStoreOrder(
        req.db,
        req.user,
        req.params.orderId,
        req.body.status
      );
      res.json(order);
    })
  );

  router.post(
    "/businesses/:id/orders/:orderId/unfulfilled",
    asyncHandler(async (req, res) => {
      const order = await orderService.unfulfill(
        req.db,
        req.tx,
        req.user,
        req.params.orderId,
        req.body.reason
      );
      res.json(order);
    })
  );

  return router;
};
