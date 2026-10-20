import express from "express";
import { authenticate, requireSuperAdmin } from "../../middleware/auth.js";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import orderService from "../../src/services/orderService.js";
import { serializeOrderSummary } from "../../src/services/orderEvents.js";
import orderRepo from "../../src/repositories/orderRepository.js";

const ACTIVE_STATUSES = ["pending", "accepted", "at_store", "on_the_way", "arrived"];

const parsePositiveInt = (value) => {
  const n = parseInt(value, 10);
  return Number.isInteger(n) && n > 0 ? n : undefined;
};

const parseDate = (value) => {
  const text = String(value || "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : undefined;
};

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
    const filters = {
      statuses,
      businessId: parsePositiveInt(req.query.business_id),
      driverId: req.query.driver_id ? String(req.query.driver_id).trim() : undefined,
      q: String(req.query.q || "").trim() || undefined,
      from: parseDate(req.query.from),
      to: parseDate(req.query.to),
    };
    const limit = Math.min(Math.max(parsePositiveInt(req.query.limit) || 20, 1), 100);
    const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
    const [rows, total] = await Promise.all([
      orderRepo.findForSuper(req.db, { ...filters, limit, offset }),
      orderRepo.countForSuper(req.db, filters),
    ]);
    res.json({
      orders: rows.map(serializeOrderSummary),
      total,
      limit,
      offset,
      has_more: offset + rows.length < total,
    });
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
