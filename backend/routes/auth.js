import express from "express";
import { authenticate } from "../middleware/auth.js";
import { sendVerificationEmail } from "../helpers/notifications.js";
import { authLimiter } from "../middleware/rateLimiter.js";
import { validate } from "../helpers/validate.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import authService from "../src/services/authService.js";
import legalService from "../src/services/legalService.js";

const registerRules = validate({
  email: { required: true, type: "email", maxLength: 255 },
  password: { required: true, minLength: 6, maxLength: 128 },
  first_name: { required: true, maxLength: 100 },
  last_name: { required: true, maxLength: 100 },
  phone: { required: true, pattern: /^\d{10}$/ },
  phone_token: { required: true, maxLength: 64 },
  terms_accepted: { required: true, type: "boolean" },
  terms_version: { required: true, maxLength: 20 },
});

const loginRules = validate({
  identifier: { required: true, maxLength: 255 },
  password: { required: true, maxLength: 128 },
});

const totpLoginRules = validate({
  ticket: { required: true, maxLength: 2048 },
  code: { required: true, pattern: /^\d{6}$/ },
});

const factorLoginRules = validate({
  ticket: { required: true, maxLength: 2048 },
  method: { required: true, oneOf: ["totp", "email"] },
  code: { required: true, pattern: /^\d{6}$/ },
});

const emailCodeRules = validate({
  ticket: { required: true, maxLength: 2048 },
});

export default () => {
  const router = express.Router();

  router.post("/auth/check-phone", authLimiter, asyncHandler(async (req, res) => {
    if (!req.body.phone) return res.status(400).json({ error: "Teléfono requerido" });
    const result = await authService.checkPhone(req.db, req.body.phone);
    res.json(result);
  }));

  router.post("/auth/register", authLimiter, registerRules, asyncHandler(async (req, res) => {
    const result = await req.tx((q) =>
      authService.register(q, req.body, legalService.requestMeta(req))
    );
    if (!result.email_verified) {
      await sendVerificationEmail(req.db, {
        email: result.email,
        uid: result.uid,
        firstName: result.first_name,
        lastName: result.last_name,
      });
    }
    res.status(201).json(result);
  }));

  router.post("/auth/login", authLimiter, loginRules, asyncHandler(async (req, res) => {
    const result = await authService.login(req.db, req.body.identifier, req.body.password);
    res.json(result);
  }));

  router.post("/auth/login/totp", authLimiter, totpLoginRules, asyncHandler(async (req, res) => {
    const result = await authService.loginWithTotp(req.db, req.body.ticket, req.body.code);
    res.json(result);
  }));

  router.post("/auth/login/email-code", authLimiter, emailCodeRules, asyncHandler(async (req, res) => {
    const result = await authService.sendLoginEmailCode(req.db, req.body.ticket);
    res.json(result);
  }));

  router.post("/auth/login/verify", authLimiter, factorLoginRules, asyncHandler(async (req, res) => {
    const result = await authService.loginWithFactor(
      req.db,
      req.body.ticket,
      req.body.method,
      req.body.code
    );
    res.json(result);
  }));

  router.get("/auth/verify-email/:token", asyncHandler(async (req, res) => {
    const redirectUrl = await authService.verifyEmail(req.db, req.params.token);
    res.redirect(redirectUrl);
  }));

  router.post("/auth/resend-verification", authenticate, asyncHandler(async (req, res) => {
    const user = await authService.resendVerification(req.db, req.user.uid);
    await sendVerificationEmail(req.db, {
      email: user.email,
      uid: user.uid,
      firstName: user.first_name,
      lastName: user.last_name,
    });
    res.json({ message: "Correo de verificación enviado" });
  }));

  router.get("/me", authenticate, asyncHandler(async (req, res) => {
    const result = await authService.getMe(req.db, req.user.uid);
    res.json(result);
  }));

  return router;
};