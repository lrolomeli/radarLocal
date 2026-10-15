import express from "express";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import couponService from "../src/services/couponService.js";

export default () => {
  const router = express.Router();

  router.get(
    "/coupons/mine",
    authenticate,
    asyncHandler(async (req, res) => {
      res.json(await couponService.listMine(req.db, req.user));
    })
  );

  router.post(
    "/coupons/redeem",
    authenticate,
    asyncHandler(async (req, res) => {
      const coupon = await couponService.redeem(req.db, req.user, req.body?.code);
      res.status(201).json(coupon);
    })
  );

  return router;
};
