import express from "express";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import analyticsService from "../../src/services/analyticsService.js";
import { parseAnalyticsFilters } from "../../helpers/analytics.js";

const route = (handler) =>
  asyncHandler(async (req, res) => {
    const filters = parseAnalyticsFilters(req.query);
    res.json(await handler(req.db, filters));
  });

export default () => {
  const router = express.Router();

  router.get("/analytics/overview", route(analyticsService.getOverview));
  router.get("/analytics/growth", route(analyticsService.getGrowth));
  router.get("/analytics/operations", route(analyticsService.getOperations));
  router.get("/analytics/businesses", route(analyticsService.getBusinesses));
  router.get("/analytics/valuation", route(analyticsService.getValuation));

  return router;
};
