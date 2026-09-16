import express from "express";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import storefrontService from "../src/services/storefrontService.js";

export default () => {
  const router = express.Router();

  router.get("/businesses", asyncHandler(async (req, res) => {
    const rows = await storefrontService.listDirectory(req.db, {
      lat: req.query.lat,
      lng: req.query.lng,
      search: req.query.search,
      inRange: req.query.in_range === "1" || req.query.in_range === "true",
    });
    res.json(rows);
  }));

  router.get("/businesses/featured", asyncHandler(async (req, res) => {
    const rows = await storefrontService.listFeatured(req.db, { limit: req.query.limit });
    res.json(rows);
  }));

  router.get("/map/businesses", asyncHandler(async (req, res) => {
    const pins = await storefrontService.listMapPins(req.db, {
      lat: req.query.lat,
      lng: req.query.lng,
      inRange: req.query.in_range === "1" || req.query.in_range === "true",
    });
    res.json(pins);
  }));

  router.get("/businesses/:slug", asyncHandler(async (req, res) => {
    const storefront = await storefrontService.getStorefront(req.db, req.params.slug, {
      lat: req.query.lat,
      lng: req.query.lng,
    });
    if (!storefront) return res.status(404).json({ error: "Negocio no encontrado" });
    res.json(storefront);
  }));

  return router;
};
