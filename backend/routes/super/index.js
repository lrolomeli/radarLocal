import express from "express";
import {
  authenticate,
  requireSuperAdmin,
  requireSuperKey,
  requireSuperKeyForMutations,
} from "../../middleware/auth.js";
import businessesRoutes from "./businesses.js";
import businessClaimsRoutes from "./businessClaims.js";
import dashboardRoutes from "./dashboard.js";
import officesRoutes from "./offices.js";
import unitsRoutes from "./units.js";
import ordersRoutes from "./orders.js";
import orderRequestsRoutes from "./orderRequests.js";
import usersRoutes from "./users.js";
import settingsRoutes from "./settings.js";
import couponsRoutes from "./coupons.js";
import suggestionsRoutes from "./suggestions.js";
import analyticsRoutes from "./analytics.js";
import externalSalesRoutes from "./externalSales.js";
import businessRequestsRoutes from "./businessRequests.js";

export default () => {
  const router = express.Router();

  router.use(authenticate, requireSuperAdmin);

  router.post("/security/verify", requireSuperKey, (_req, res) => {
    res.json({ ok: true });
  });

  router.use(requireSuperKeyForMutations);

  router.use(dashboardRoutes());
  router.use(businessesRoutes());
  router.use(businessClaimsRoutes());
  router.use(officesRoutes());
  router.use(unitsRoutes());
  router.use(ordersRoutes());
  router.use(orderRequestsRoutes());
  router.use(usersRoutes());
  router.use(settingsRoutes());
  router.use(couponsRoutes());
  router.use(suggestionsRoutes());
  router.use(analyticsRoutes());
  router.use(externalSalesRoutes());
  router.use(businessRequestsRoutes());
  return router;
};
