import express from "express";
import { authenticate, requireDriver } from "../middleware/auth.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import driverService from "../src/services/driverService.js";

export default () => {
  const router = express.Router();

  router.use("/driver", authenticate, requireDriver);

  router.get("/driver/me", asyncHandler(async (req, res) => {
    res.json(await driverService.getProfile(req.db, req.user.uid));
  }));

  router.get("/driver/orders/available", asyncHandler(async (req, res) => {
    res.json(await driverService.listAvailable(req.db, req.user.uid));
  }));

  router.get("/driver/orders/active", asyncHandler(async (req, res) => {
    res.json(await driverService.listActive(req.db, req.user.uid));
  }));

  router.get("/driver/orders/history", asyncHandler(async (req, res) => {
    res.json(await driverService.history(req.db, req.user.uid));
  }));

  router.put("/driver/availability", asyncHandler(async (req, res) => {
    res.json(await driverService.setAvailability(req.db, req.user.uid, req.body));
  }));

  router.post("/driver/orders/:id/accept", asyncHandler(async (req, res) => {
    res.json(await driverService.acceptOrder(req.db, req.user, req.params.id));
  }));

  router.post("/driver/orders/:id/release", asyncHandler(async (req, res) => {
    res.json(await driverService.releaseOrder(req.db, req.user, req.params.id));
  }));

  router.post("/driver/orders/:id/at-store", asyncHandler(async (req, res) => {
    res.json(await driverService.atStore(req.db, req.user, req.params.id));
  }));

  router.post("/driver/orders/:id/on-the-way", asyncHandler(async (req, res) => {
    res.json(await driverService.onTheWay(req.db, req.user, req.params.id));
  }));

  router.post("/driver/orders/:id/arrived", asyncHandler(async (req, res) => {
    res.json(await driverService.arrived(req.db, req.user, req.params.id));
  }));

  router.post("/driver/orders/:id/delivered", asyncHandler(async (req, res) => {
    res.json(await driverService.deliverOrder(req.db, req.user, req.params.id, req.body?.code));
  }));

  router.post("/driver/orders/:id/unfulfilled", asyncHandler(async (req, res) => {
    res.json(await driverService.unfulfillOrder(req.db, req.tx, req.user, req.params.id, req.body?.reason));
  }));

  return router;
};
