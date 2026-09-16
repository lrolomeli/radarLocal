import express from "express";
import businessesRoutes from "./businesses.js";
import unitsRoutes from "./units.js";
import catalogRoutes from "./catalog.js";

export default () => {
  const router = express.Router();
  router.use(businessesRoutes());
  router.use(unitsRoutes());
  router.use(catalogRoutes());
  return router;
};