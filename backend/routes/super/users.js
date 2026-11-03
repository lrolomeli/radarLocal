import express from "express";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import superUserService from "../../src/services/superUserService.js";
import accountSecurityService from "../../src/services/accountSecurityService.js";
import platformFeeService from "../../src/services/platformFeeService.js";

export default () => {
  const router = express.Router();

  router.get("/users", asyncHandler(async (req, res) => {
    res.json(await superUserService.listUsers(req.db, { search: req.query.search }));
  }));

  router.get("/users/:uid", asyncHandler(async (req, res) => {
    res.json(await superUserService.getUser(req.db, req.params.uid));
  }));

  router.get("/users/:uid/commission", asyncHandler(async (req, res) => {
    res.json(
      await platformFeeService.getLedger(req.db, {
        fulfillerType: "driver",
        fulfillerId: String(req.params.uid),
      })
    );
  }));

  router.post("/users/:uid/commission-payments", asyncHandler(async (req, res) => {
    const ledger = await platformFeeService.registerPayment(
      req.db,
      req.tx,
      { fulfillerType: "driver", fulfillerId: String(req.params.uid) },
      req.body || {},
      req.user.uid
    );
    res.status(201).json(ledger);
  }));

  router.post("/users/:uid/promote", asyncHandler(async (req, res) => {
    res.json(
      await superUserService.promote(req.db, req.params.uid, {
        business_id: req.body.business_id,
      })
    );
  }));

  router.post("/users/:uid/businesses", asyncHandler(async (req, res) => {
    const { business_id: businessId, action } = req.body;
    const result =
      action === "remove"
        ? await superUserService.removeBusiness(req.db, req.params.uid, {
            business_id: businessId,
          })
        : await superUserService.assignBusiness(req.db, req.params.uid, {
            business_id: businessId,
          });
    res.json(result);
  }));

  router.post("/users/:uid/make-driver", asyncHandler(async (req, res) => {
    res.json(
      await superUserService.makeDriver(req.db, req.params.uid, {
        active: req.body.active,
        base_latitude: req.body.base_latitude,
        base_longitude: req.body.base_longitude,
      })
    );
  }));

  router.post("/users/:uid/driver-level", asyncHandler(async (req, res) => {
    res.json(
      await superUserService.setDriverLevel(req.db, req.params.uid, {
        level: req.body.level,
      })
    );
  }));

  router.post("/users/:uid/driver-request", asyncHandler(async (req, res) => {
    if (req.body.action !== "dismiss") {
      return res.status(400).json({ error: "Acción inválida" });
    }
    res.json(await superUserService.dismissDriverRequest(req.db, req.params.uid));
  }));

  router.post("/users/:uid/suspension", asyncHandler(async (req, res) => {
    res.json(
      await superUserService.setUserSuspension(req.db, req.user.uid, req.params.uid, {
        suspended: req.body.suspended,
        reason: req.body.reason,
        permanent: req.body.permanent,
        until: req.body.until,
      })
    );
  }));

  const resetSecondFactor = asyncHandler(async (req, res) => {
    res.json(
      await accountSecurityService.resetUserSecondFactor(req.db, req.user.uid, req.params.uid)
    );
  });

  router.post("/users/:uid/reset-second-factor", resetSecondFactor);
  router.post("/users/:uid/reset-totp", resetSecondFactor);

  router.post("/users/:uid/delete", asyncHandler(async (req, res) => {
    res.json(
      await req.tx((q) => superUserService.deleteUser(q, req.user.uid, req.params.uid))
    );
  }));

  return router;
};
