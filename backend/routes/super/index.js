import express from "express";
import {
  authenticate,
  requireSuperAdmin,
  requireSuperKey,
  requireSuperKeyForMutations,
} from "../../middleware/auth.js";
import businessesRoutes from "./businesses.js";
import dashboardRoutes from "./dashboard.js";
import officesRoutes from "./offices.js";
import unitsRoutes from "./units.js";
import catalogRoutes from "./catalog.js";
import ordersRoutes from "./orders.js";
import usersRoutes from "./users.js";
import settingsRoutes from "./settings.js";
import couponsRoutes from "./coupons.js";

export default () => {
  const router = express.Router();

  router.use(authenticate, requireSuperAdmin);

  router.post("/security/verify", requireSuperKey, (_req, res) => {
    res.json({ ok: true });
  });

  router.use(requireSuperKeyForMutations);

  router.use(dashboardRoutes());
  router.use(businessesRoutes());
  router.use(officesRoutes());
  router.use(unitsRoutes());
  router.use(catalogRoutes());
  router.use(ordersRoutes());
  router.use(usersRoutes());
  router.use(settingsRoutes());
  router.use(couponsRoutes());
  return router;
};
