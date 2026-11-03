import express from "express";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import orderRequestService from "../../src/services/orderRequestService.js";

export default () => {
  const router = express.Router();

  router.get(
    "/businesses/:id/order-requests",
    asyncHandler(async (req, res) => {
      res.json(await orderRequestService.listForBusiness(req.db, req.businessId, req.query));
    })
  );

  router.get(
    "/businesses/:id/order-requests/pending-count",
    asyncHandler(async (req, res) => {
      const count = await orderRequestService.pendingCountForBusiness(req.db, req.businessId);
      res.json({ count });
    })
  );

  router.post(
    "/businesses/:id/order-requests/:requestId/status",
    asyncHandler(async (req, res) => {
      const request = await orderRequestService.updateStatus(
        req.db,
        req.user,
        req.params.requestId,
        req.body || {},
        { businessId: req.businessId }
      );
      res.json(request);
    })
  );

  return router;
};
