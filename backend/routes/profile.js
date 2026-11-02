import express from "express";
import { authenticate, requireNotSuspended } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimiter.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import addressRepo from "../src/repositories/addressRepository.js";
import userRepo from "../src/repositories/userRepository.js";
import notificationService from "../src/services/notificationService.js";
import superAlerts from "../src/services/superAlerts.js";
import accountSecurityService from "../src/services/accountSecurityService.js";
import legalService from "../src/services/legalService.js";
import { publish } from "../src/services/eventsService.js";

const validateAddress = (body) => {
  if (!body.street || !body.street.trim()) return "Calle es requerida";
  if (body.street.length > 200) return "La calle no puede exceder 200 caracteres";
  if (!body.ext_num || !body.ext_num.trim()) return "Número exterior es requerido";
  if (body.int_num && body.int_num.length > 20) return "El número interior no puede exceder 20 caracteres";
  if (body.notes && body.notes.length > 300) return "Las notas no pueden exceder 300 caracteres";
  if (body.zip && !/^\d{5}$/.test(body.zip)) return "El código postal debe tener 5 dígitos";
  if (
    body.latitude !== undefined &&
    body.latitude !== null &&
    body.latitude !== "" &&
    (Number.isNaN(Number(body.latitude)) || Math.abs(Number(body.latitude)) > 90)
  ) {
    return "Latitud inválida";
  }
  if (
    body.longitude !== undefined &&
    body.longitude !== null &&
    body.longitude !== "" &&
    (Number.isNaN(Number(body.longitude)) || Math.abs(Number(body.longitude)) > 180)
  ) {
    return "Longitud inválida";
  }
  return null;
};

export default () => {
  const router = express.Router();

  router.get("/profile/addresses", authenticate, asyncHandler(async (req, res) => {
    const rows = await addressRepo.findAllByUserId(req.db, req.user.uid);
    res.json(rows);
  }));

  router.get("/profile/addresses/:id", authenticate, asyncHandler(async (req, res) => {
    const address = await addressRepo.findByIdAndUserId(req.db, req.params.id, req.user.uid);
    if (!address) return res.status(404).json({ error: "Dirección no encontrada" });
    res.json(address);
  }));

  router.post("/profile/addresses", authenticate, requireNotSuspended, asyncHandler(async (req, res) => {
    const invalid = validateAddress(req.body);
    if (invalid) return res.status(400).json({ error: invalid });

    const count = await addressRepo.countByUserId(req.db, req.user.uid);
    const address = await addressRepo.create(req.db, req.user.uid, {
      ...req.body,
      is_active: count === 0,
    });
    res.status(201).json(address);
  }));

  router.put("/profile/addresses/:id", authenticate, requireNotSuspended, asyncHandler(async (req, res) => {
    const invalid = validateAddress(req.body);
    if (invalid) return res.status(400).json({ error: invalid });

    const address = await addressRepo.update(req.db, req.params.id, req.user.uid, req.body);
    if (!address) return res.status(404).json({ error: "Dirección no encontrada" });
    res.json(address);
  }));

  router.put("/profile/addresses/:id/active", authenticate, requireNotSuspended, asyncHandler(async (req, res) => {
    const address = await addressRepo.setActive(req.db, req.user.uid, req.params.id);
    if (!address) return res.status(404).json({ error: "Dirección no encontrada" });
    res.json(address);
  }));

  router.delete("/profile/addresses/:id", authenticate, requireNotSuspended, asyncHandler(async (req, res) => {
    const removed = await addressRepo.remove(req.db, req.params.id, req.user.uid);
    if (!removed) return res.status(404).json({ error: "Dirección no encontrada" });
    if (removed.is_active) {
      await addressRepo.setLatestAsActive(req.db, req.user.uid);
    }
    res.json({ message: "Dirección eliminada" });
  }));

  router.get("/profile/security/status", authenticate, asyncHandler(async (req, res) => {
    res.json(await accountSecurityService.securityStatus(req.db, req.user.uid));
  }));

  router.post("/profile/security/password", authenticate, authLimiter, asyncHandler(async (req, res) => {
    res.json(
      await accountSecurityService.changePassword(
        req.db,
        req.user.uid,
        req.body.current_password,
        req.body.new_password
      )
    );
  }));

  router.post("/profile/security/email/enable", authenticate, authLimiter, asyncHandler(async (req, res) => {
    res.json(await accountSecurityService.enableEmailOtp(req.db, req.user.uid));
  }));

  router.post("/profile/security/email/disable/code", authenticate, authLimiter, asyncHandler(async (req, res) => {
    res.json(await accountSecurityService.sendEmailOtpDisableCode(req.db, req.user.uid));
  }));

  router.post("/profile/security/email/disable", authenticate, authLimiter, asyncHandler(async (req, res) => {
    res.json(await accountSecurityService.disableEmailOtp(req.db, req.user.uid, req.body.code));
  }));

  router.get("/profile/security/totp/status", authenticate, asyncHandler(async (req, res) => {
    res.json(await accountSecurityService.totpStatus(req.db, req.user.uid));
  }));

  router.post("/profile/security/totp/setup", authenticate, authLimiter, asyncHandler(async (req, res) => {
    res.json(await accountSecurityService.setupTotp(req.db, req.user.uid));
  }));

  router.post("/profile/security/totp/verify", authenticate, authLimiter, asyncHandler(async (req, res) => {
    res.json(await accountSecurityService.confirmTotp(req.db, req.user.uid, req.body.totp));
  }));

  router.post("/profile/security/totp/disable", authenticate, authLimiter, asyncHandler(async (req, res) => {
    res.json(await accountSecurityService.disableTotp(req.db, req.user.uid, req.body.totp));
  }));

  router.post("/profile/become-driver", authenticate, requireNotSuspended, asyncHandler(async (req, res) => {
    const user = await userRepo.findByUid(req.db, req.user.uid);
    if (!user) return res.status(404).json({ error: "Usuario no encontrado" });

    legalService.assertAccepted(req.body, "driver_terms");

    const { rows: drivers } = await req.db(
      "SELECT active FROM public.drivers WHERE user_id = $1",
      [req.user.uid]
    );
    if (drivers[0]?.active) {
      return res.status(409).json({ error: "Ya eres repartidor" });
    }

    if (!user.driver_requested) {
      await req.tx(async (q) => {
        await userRepo.setDriverRequested(q, req.user.uid, true);
        await legalService.record(q, {
          userId: req.user.uid,
          document: "driver_terms",
          context: "driver_request",
          subjectType: "user",
          subjectId: req.user.uid,
          ...legalService.requestMeta(req),
        });
      });
      await notificationService.notifyDriverRequest(req.db, user);
      await superAlerts.notifyDriverRequest(req.db, user);
      publish("super", "driver_request", {
        user: { uid: user.uid, first_name: user.first_name, last_name: user.last_name },
      });
    }

    res.json({
      message:
        "Hemos registrado que deseas ser repartidor, una vez que se revise tu solicitud te notificaremos cómo continuar.",
    });
  }));

  return router;
};