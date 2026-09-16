import express from "express";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import unitRepo from "../../src/repositories/unitRepository.js";

export default () => {
  const router = express.Router();

  router.get(
    "/businesses/:id/units",
    asyncHandler(async (req, res) => {
      res.json(await unitRepo.findAll(req.db, { activeOnly: true }));
    })
  );

  return router;
};
