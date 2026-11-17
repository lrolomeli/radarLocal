import express from "express";
import { authenticate, authenticateOptional } from "../middleware/auth.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import placeRepository from "../src/repositories/placeRepository.js";
import placeService from "../src/services/placeService.js";
import explorerService from "../src/services/explorerService.js";

export default () => {
  const router = express.Router();

  router.get(
    "/places/nearby",
    asyncHandler(async (req, res) => {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return res.status(400).json({ error: "lat y lng son requeridos" });
      }

      const radius = Number(req.query.radius) || 5;
      const limit = Number(req.query.limit) || 20;
      const includePending =
        req.query.include_pending === "1" || req.query.include_pending === "true";

      const places = await placeRepository.findNearby(req.db, {
        lat,
        lng,
        radiusKm: radius,
        limit,
        includePending,
      });

      res.json({ data: places });
    })
  );

  router.get(
    "/discover",
    asyncHandler(async (req, res) => {
      const data = await placeRepository.discover(req.db);
      res.json({ data });
    })
  );

  router.get(
    "/explorer/ranks",
    asyncHandler(async (_req, res) => {
      res.json({ data: explorerService.RANKS });
    })
  );

  router.get(
    "/explorer/me",
    authenticate,
    asyncHandler(async (req, res) => {
      const profile = await explorerService.getProfile(req.db, req.user.uid);
      if (!profile) return res.status(404).json({ error: "Usuario no encontrado" });
      res.json({ data: profile });
    })
  );

  router.post(
    "/places",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await placeService.createPlace(req.db, req.user.uid, req.body);
      res.status(201).json({ data });
    })
  );

  router.get(
    "/places/mine",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await placeService.listMine(req.db, req.user.uid);
      res.json({ data });
    })
  );

  router.get(
    "/places/pending-nearby",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await placeService.pendingNearby(req.db, req.user.uid, req.query);
      res.json({ data });
    })
  );

  router.get(
    "/places/:id",
    authenticateOptional,
    asyncHandler(async (req, res) => {
      const data = await placeService.getPlace(
        req.db,
        req.params.id,
        req.user?.uid || null
      );
      res.json({ data });
    })
  );

  router.post(
    "/places/:id/confirm",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await placeService.confirmPlace(
        req.db,
        req.user.uid,
        req.params.id,
        req.body
      );
      res.json({ data });
    })
  );

  return router;
};
