import express from "express";
import businessesRoutes from "./businesses.js";
import unitsRoutes from "./units.js";
import catalogRoutes from "./catalog.js";
import ordersRoutes from "./orders.js";
import usersRoutes from "./users.js";

export default () => {
  const router = express.Router();
  router.use(businessesRoutes());
  router.use(unitsRoutes());
  router.use(catalogRoutes());
  router.use(ordersRoutes());
  router.use(usersRoutes());
  return router;
};