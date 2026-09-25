import express from "express";
import crypto from "crypto";
import twilio from "twilio";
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
      code = "12345";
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

  router.post("/phone/twilio-events", asyncHandler(async (req, res) => {
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    if (!authToken) {
      console.error("[Twilio Verify status] TWILIO_AUTH_TOKEN no configurado; evento rechazado");
      return res.status(503).json({ error: "Twilio no configurado" });
    }

    const appUrl = (process.env.APP_URL || "").replace(/\/$/, "");
    if (!appUrl) {
      console.error("[Twilio Verify status] APP_URL no configurado; no se puede validar la firma");
      return res.status(503).json({ error: "APP_URL no configurado" });
    }

    const rawBody = req.rawBody ? req.rawBody.toString("utf8") : "";
    const signature = req.headers["x-twilio-signature"] || "";
    const url = `${appUrl}${req.originalUrl}`;

    let valid = false;
    try {
      valid = twilio.validateRequestWithBody(authToken, signature, url, rawBody);
    } catch (err) {
      console.error(`[Twilio Verify status] Error validando firma: ${err.message}`);
    }
    if (!valid) {
      console.error(`[Twilio Verify status] Firma inválida desde ${req.ip}`);
      return res.status(403).json({ error: "Firma inválida" });
    }

    let events;
    try {
      events = JSON.parse(rawBody);
    } catch {
      return res.status(400).json({ error: "JSON inválido" });
    }
    if (!Array.isArray(events)) events = [events];

    for (const ev of events) {
      const d = ev.data || {};
      await req.db(
        `INSERT INTO public.twilio_message_events
           (event_id, event_type, message_status, channel, verification_sid, attempt_sid,
            service_sid, account_sid, to_phone, mcc, mnc, number_segments, has_fallback,
            is_fallback, occurred_at, raw)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
         ON CONFLICT (event_id) DO NOTHING`,
        [
          ev.id || null, ev.type || null, d.message_status || null, d.channel || null,
          d.verification_sid || null, d.attempt_sid || null, d.service_sid || null,
          d.account_sid || null, d.to || null, d.mcc || null, d.mnc || null,
          d.number_segments ?? null, d.has_fallback ?? null, d.is_fallback ?? null,
          d.created_at || ev.time || null, JSON.stringify(ev),
        ]
      );

      const carrier = `${d.mcc || "?"}/${d.mnc || "?"}`;
      if (d.message_status === "UNDELIVERED" || d.message_status === "FAILED") {
        console.error(`[Twilio Verify status] ${d.message_status} to=${d.to} verification=${d.verification_sid} attempt=${d.attempt_sid} carrier=${carrier}`);
      } else {
        console.log(`[Twilio Verify status] ${d.message_status} to=${d.to} verification=${d.verification_sid} attempt=${d.attempt_sid} carrier=${carrier}`);
      }
    }

    res.status(200).json({ received: true });
  }));

  return router;
};