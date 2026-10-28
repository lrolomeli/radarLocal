import express from "express";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import superDashboardService from "../../src/services/superDashboardService.js";

export default () => {
  const router = express.Router();

  router.get("/dashboard", asyncHandler(async (req, res) => {
    res.json(await superDashboardService.getDashboard(req.db));
  }));

  return router;
};
