import express from "express";
import { authenticate, requireSuperAdmin } from "../../middleware/auth.js";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import superUserService from "../../src/services/superUserService.js";

export default () => {
  const router = express.Router();

  router.use(authenticate, requireSuperAdmin);

  router.get("/totp/status", asyncHandler(async (req, res) => {
    res.json(await superUserService.totpStatus(req.db, req.user.uid));
  }));

  router.post("/totp/setup", asyncHandler(async (req, res) => {
    res.json(await superUserService.setupTotp(req.db, req.user.uid));
  }));

  router.post("/totp/verify", asyncHandler(async (req, res) => {
    res.json(await superUserService.confirmTotp(req.db, req.user.uid, req.body.totp));
  }));

  router.post("/totp/disable", asyncHandler(async (req, res) => {
    res.json(await superUserService.disableTotp(req.db, req.user.uid, req.body.totp));
  }));

  router.get("/users", asyncHandler(async (req, res) => {
    res.json(await superUserService.listUsers(req.db, { search: req.query.search }));
  }));

  router.get("/users/:uid", asyncHandler(async (req, res) => {
    res.json(await superUserService.getUser(req.db, req.params.uid));
  }));

  router.post("/users/:uid/promote", asyncHandler(async (req, res) => {
    res.json(
      await superUserService.promote(req.db, req.user.uid, req.params.uid, {
        business_id: req.body.business_id,
        totp: req.body.totp,
      })
    );
  }));

  router.post("/users/:uid/businesses", asyncHandler(async (req, res) => {
    const { business_id: businessId, totp, action } = req.body;
    const result =
      action === "remove"
        ? await superUserService.removeBusiness(req.db, req.user.uid, req.params.uid, {
            business_id: businessId,
            totp,
          })
        : await superUserService.assignBusiness(req.db, req.user.uid, req.params.uid, {
            business_id: businessId,
            totp,
          });
    res.json(result);
  }));

  router.post("/users/:uid/make-driver", asyncHandler(async (req, res) => {
    res.json(
      await superUserService.makeDriver(req.db, req.user.uid, req.params.uid, {
        totp: req.body.totp,
        active: req.body.active,
        base_latitude: req.body.base_latitude,
        base_longitude: req.body.base_longitude,
      })
    );
  }));

  router.post("/users/:uid/driver-level", asyncHandler(async (req, res) => {
    res.json(
      await superUserService.setDriverLevel(req.db, req.user.uid, req.params.uid, {
        level: req.body.level,
        totp: req.body.totp,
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
        totp: req.body.totp,
      })
    );
  }));

  router.post("/users/:uid/delete", asyncHandler(async (req, res) => {
    res.json(
      await req.tx((q) =>
        superUserService.deleteUser(q, req.user.uid, req.params.uid, {
          totp: req.body.totp,
        })
      )
    );
  }));

  return router;
};
