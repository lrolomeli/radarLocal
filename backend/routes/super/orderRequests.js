import express from "express";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import orderRequestService from "../../src/services/orderRequestService.js";

export default () => {
  const router = express.Router();

  router.get(
    "/order-requests",
    asyncHandler(async (req, res) => {
      res.json(await orderRequestService.listForSuper(req.db, req.query));
    })
  );

  router.get(
    "/order-requests/pending-count",
    asyncHandler(async (req, res) => {
      const count = await orderRequestService.pendingCountForSuper(req.db);
      res.json({ count });
    })
  );

  router.post(
    "/order-requests/:id/status",
    asyncHandler(async (req, res) => {
      res.json(
        await orderRequestService.updateStatus(req.db, req.user, req.params.id, req.body || {})
      );
    })
  );

  return router;
};
