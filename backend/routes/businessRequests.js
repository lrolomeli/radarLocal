import express from "express";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import businessRequestService from "../src/services/businessRequestService.js";

export default () => {
  const router = express.Router();

  router.post(
    "/business-requests",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await businessRequestService.createRequest(
        req.db,
        req.user.uid,
        req.body
      );
      res.status(201).json({ data });
    })
  );

  router.get(
    "/business-requests/mine",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await businessRequestService.listMine(req.db, req.user.uid);
      res.json({ data });
    })
  );

  router.get(
    "/invites/:token",
    asyncHandler(async (req, res) => {
      const data = await businessRequestService.getInviteStatus(
        req.db,
        req.params.token
      );
      res.json({ data });
    })
  );

  return router;
};
