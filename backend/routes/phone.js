import express from "express";
import crypto from "crypto";
import { sendPhoneVerification, checkPhoneVerification } from "../helpers/notifications.js";
import { smsIpLimiter, authLimiter } from "../middleware/rateLimiter.js";
import { validate } from "../helpers/validate.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import { normalizePhone } from "../src/utils/phone.js";
import phoneVerificationRepo from "../src/repositories/phoneVerificationRepository.js";

const sendCodeRules = validate({
  phone: { required: true, pattern: /^\d{10}$/ },
});

const verifyCodeRules = validate({
  phone: { required: true, pattern: /^\d{10}$/ },
  code: { required: true, pattern: /^\d{4,10}$/ },
});

export default () => {
  const router = express.Router();

  router.post("/phone/send-code", smsIpLimiter, sendCodeRules, asyncHandler(async (req, res) => {
    const normalized = normalizePhone(req.body.phone);

    const recentCount = await phoneVerificationRepo.getRecentCount(req.db, normalized, 24);
    if (recentCount >= 25) {
      return res.status(429).json({ error: "Demasiados intentos para este número. Intenta de nuevo en 24 horas." });
    }

    const devMode = process.env.PHONE_VERIFICATION_ENABLED === "false";
    let code;
    if (devMode) {
      code = "012345";
      console.log(`[Phone OTP dev] Phone: ${normalized} | Code: ${code} | (PHONE_VERIFICATION_ENABLED=false)`);
    } else {
      const result = await sendPhoneVerification(normalized);
      code = result === null ? "twilio-managed" : result;
    }

    await phoneVerificationRepo.create(req.db, {
      phone: normalized,
      code,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    res.status(200).json({ message: "Código enviado", dev_mode: devMode });
  }));

  router.post("/phone/verify-code", authLimiter, verifyCodeRules, asyncHandler(async (req, res) => {
    const normalized = normalizePhone(req.body.phone);
    const code = req.body.code.trim();
    const devMode = process.env.PHONE_VERIFICATION_ENABLED === "false";

    let twilioResult = null;
    if (!devMode) {
      twilioResult = await checkPhoneVerification(normalized, code);
    }

    const twilioHandled = !devMode && twilioResult !== null;
    if (twilioHandled) {
      if (twilioResult === false) {
        return res.status(400).json({ error: "Código incorrecto o expirado" });
      }
      const token = crypto.randomBytes(32).toString("hex");
      const tokenExpiry = new Date(Date.now() + 30 * 60 * 1000);
      await req.db(
        "INSERT INTO public.phone_verifications (phone, code, expires_at, verified, token) VALUES ($1, $2, $3, true, $4)",
        [normalized, code, tokenExpiry, token]
      );
      return res.status(200).json({ token });
    }

    // Dev mode or Twilio unavailable → local DB fallback
    const { rows } = await req.db(
      "SELECT id FROM public.phone_verifications WHERE phone = $1 AND code = $2 AND expires_at > NOW() AND verified = false ORDER BY created_at DESC LIMIT 1",
      [normalized, code]
    );
    if (!rows.length) return res.status(400).json({ error: "Código incorrecto o expirado" });

    const token = crypto.randomBytes(32).toString("hex");
    const tokenExpiry = new Date(Date.now() + 30 * 60 * 1000);
    await req.db(
      "UPDATE public.phone_verifications SET verified = true, token = $1, expires_at = $2 WHERE id = $3",
      [token, tokenExpiry, rows[0].id]
    );
    res.status(200).json({ token });
  }));

  return router;
};