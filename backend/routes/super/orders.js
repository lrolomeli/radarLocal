import express from "express";
import { authenticate, requireSuperAdmin } from "../../middleware/auth.js";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import orderService from "../../src/services/orderService.js";
import orderRepo from "../../src/repositories/orderRepository.js";

const ACTIVE_STATUSES = ["pending", "accepted", "at_store", "on_the_way", "arrived"];

export default () => {
  const router = express.Router();

  router.use(authenticate, requireSuperAdmin);

  router.get("/orders", asyncHandler(async (req, res) => {
    const active = req.query.active === "1" || req.query.active === "true";
    const rawStatus = String(req.query.status || "").trim();
    const statuses = active
      ? ACTIVE_STATUSES
      : rawStatus === "active"
        ? ACTIVE_STATUSES
        : rawStatus
          ? rawStatus.split(",").map((value) => value.trim()).filter(Boolean)
          : undefined;
    const rows = await orderRepo.findAll(req.db, {
      statuses,
      businessId: req.query.business_id ? parseInt(req.query.business_id, 10) : undefined,
    });
    res.json(
      rows.map((order) =>
        orderService.serializeOrder(order, {
          includeContacts: true,
          forceDriverPhone: true,
        })
      )
    );
  }));

  router.get("/orders/:id", asyncHandler(async (req, res) => {
    res.json(await orderService.getOrder(req.db, req.user, req.params.id));
  }));

  router.post("/orders/:id/accept", asyncHandler(async (req, res) => {
    res.json(await orderService.accept(req.db, req.user, req.params.id));
  }));

  router.post("/orders/:id/delivered", asyncHandler(async (req, res) => {
    res.json(await orderService.deliver(req.db, req.user, req.params.id));
  }));

  router.post("/orders/:id/unfulfilled", asyncHandler(async (req, res) => {
    res.json(await orderService.unfulfill(req.db, req.tx, req.user, req.params.id, req.body.reason));
  }));

  return router;
};
