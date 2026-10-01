import express from "express";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import storefrontService from "../src/services/storefrontService.js";
import settingsRepo from "../src/repositories/settingsRepository.js";

export default () => {
  const router = express.Router();

  router.get("/config", asyncHandler(async (req, res) => {
    const delivery = await settingsRepo.getDeliveryConfig(req.db);
    const pricingMode = await settingsRepo.getPricingMode(req.db);
    const commissionRate = await settingsRepo.getCommissionRate(req.db);
    res.json({
      delivery_meters_per_peso: delivery.metersPerPeso,
      delivery_peso_per_product: delivery.pesoPerProduct,
      delivery_peso_per_kg: delivery.pesoPerKg,
      pricing_mode: pricingMode,
      commission_rate: commissionRate,
    });
  }));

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

  router.get("/businesses/product-stacks", asyncHandler(async (req, res) => {
    const stacks = await storefrontService.listProductStacks(req.db, {
      businesses: req.query.businesses,
      perBusiness: req.query.per_business,
      lat: req.query.lat,
      lng: req.query.lng,
      inRange: req.query.in_range === "1" || req.query.in_range === "true",
    });
    res.json(stacks);
  }));

  router.get("/businesses/products", asyncHandler(async (req, res) => {
    const rows = await storefrontService.searchProducts(req.db, {
      search: req.query.search,
      lat: req.query.lat,
      lng: req.query.lng,
      inRange: req.query.in_range === "1" || req.query.in_range === "true",
      limit: req.query.limit,
    });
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
