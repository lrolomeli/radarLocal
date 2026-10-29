import express from "express";
import multer from "multer";
import { authenticate, requireDriver, requireNotSuspended } from "../middleware/auth.js";
import { MAX_UPLOAD_BYTES, imageFileFilter } from "../helpers/images.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import driverService from "../src/services/driverService.js";
import fraudReportService from "../src/services/fraudReportService.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter: imageFileFilter,
});

export default () => {
  const router = express.Router();

  router.use("/driver", authenticate, requireDriver, requireNotSuspended);

  router.get("/driver/me", asyncHandler(async (req, res) => {
    res.json(await driverService.getProfile(req.db, req.user.uid));
  }));

  router.get("/driver/orders/requests", asyncHandler(async (req, res) => {
    res.json(await driverService.listRequests(req.db, req.user.uid));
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

  router.put("/driver/zone", asyncHandler(async (req, res) => {
    res.json(await driverService.setZone(req.db, req.user.uid, req.body));
  }));

  router.post("/driver/orders/:id/accept", asyncHandler(async (req, res) => {
    res.json(await driverService.acceptOrder(req.db, req.tx, req.user, req.params.id));
  }));

  router.post("/driver/orders/at-store-batch", asyncHandler(async (req, res) => {
    res.json(await driverService.atStoreBatch(req.db, req.user, req.body?.business_id));
  }));

  router.post("/driver/orders/:id/reject", asyncHandler(async (req, res) => {
    res.json(await driverService.rejectOrder(req.db, req.tx, req.user, req.params.id));
  }));

  router.post("/driver/orders/:id/release", asyncHandler(async (req, res) => {
    res.json(await driverService.releaseOrder(req.db, req.tx, req.user, req.params.id));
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

  router.post(
    "/driver/orders/:id/report-fraud",
    upload.array("evidence", 5),
    asyncHandler(async (req, res) => {
      res.json(
        await fraudReportService.reportFraud(req.db, req.tx, req.user, req.params.id, {
          reason: req.body?.reason,
          files: req.files,
        })
      );
    })
  );

  router.get("/driver/fraud-reports", asyncHandler(async (req, res) => {
    res.json(await fraudReportService.listDriverReturns(req.db, req.user.uid));
  }));

  router.post("/driver/fraud-reports/:id/complete", asyncHandler(async (req, res) => {
    res.json(
      await fraudReportService.completeReturn(req.db, req.tx, req.user, req.params.id, {
        code: req.body?.code,
      })
    );
  }));

  return router;
};
