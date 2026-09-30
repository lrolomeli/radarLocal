import express from "express";
import { authenticate, requireBusinessAccess } from "../../middleware/auth.js";
import businessesRoutes from "./businesses.js";
import businessRoutes from "./business.js";
import unitsRoutes from "./units.js";
import categoriesRoutes from "./categories.js";
import productsRoutes from "./products.js";
import groupingsRoutes from "./groupings.js";
import brandRoutes from "./brand.js";
import catalogRoutes from "./catalog.js";
import aiRoutes from "./ai.js";
import ordersRoutes from "./orders.js";

export default () => {
  const router = express.Router();
  router.use(authenticate);
  router.use(businessesRoutes());
  router.use("/businesses/:id", requireBusinessAccess);
  router.use(businessRoutes());
  router.use(unitsRoutes());
  router.use(categoriesRoutes());
  router.use(productsRoutes());
  router.use(groupingsRoutes());
  router.use(brandRoutes());
  router.use(catalogRoutes());
  router.use(aiRoutes());
  router.use(ordersRoutes());
  return router;
};
