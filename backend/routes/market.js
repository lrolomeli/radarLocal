import express from "express";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import { MARKET_CATEGORIES } from "../helpers/market.js";
import marketService from "../src/services/marketService.js";

export default () => {
  const router = express.Router();

  router.get("/market/categories", (_req, res) => {
    res.json({ data: MARKET_CATEGORIES });
  });

  router.get(
    "/market/purchases",
    asyncHandler(async (req, res) => {
      const data = await marketService.getFeed(req.db, req.query);
      res.json({ data });
    })
  );

  router.get(
    "/market/purchases/me",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await marketService.getMine(req.db, req.user.uid, req.query);
      res.json({ data });
    })
  );

  router.post(
    "/market/purchases",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await marketService.createPurchase(req.db, req.user.uid, req.body);
      res.status(201).json({ data });
    })
  );

  router.post(
    "/market/purchases/:id/report",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await marketService.reportPurchase(
        req.db,
        req.user.uid,
        req.params.id,
        req.body
      );
      res.status(201).json({ data });
    })
  );

  router.get(
    "/market/businesses",
    asyncHandler(async (req, res) => {
      const data = await marketService.searchBusinesses(req.db, req.query);
      res.json({ data });
    })
  );

  router.get(
    "/market/businesses/:id",
    asyncHandler(async (req, res) => {
      const data = await marketService.getBusiness(req.db, req.params.id);
      res.json({ data });
    })
  );

  router.get(
    "/market/businesses/:id/purchases",
    asyncHandler(async (req, res) => {
      const data = await marketService.getBusinessPurchases(req.db, req.params.id, req.query);
      res.json({ data });
    })
  );

  router.get(
    "/market/businesses/:id/stats",
    asyncHandler(async (req, res) => {
      const data = await marketService.getBusinessStats(req.db, req.params.id);
      res.json({ data });
    })
  );

  router.get(
    "/market/products/suggest",
    asyncHandler(async (req, res) => {
      const data = await marketService.suggestProducts(req.db, req.query);
      res.json({ data });
    })
  );

  return router;
};
