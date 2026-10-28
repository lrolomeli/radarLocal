import crypto from "crypto";
import { AppError } from "../errors/AppError.js";
import { sendLoginOtpEmail } from "../../helpers/notifications.js";

const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const MAX_SENDS = 5;
const SEND_WINDOW = "15 minutes";
const PURPOSES = new Set(["login", "disable"]);

const normalizeCode = (code) => String(code || "").replace(/\D/g, "");

const hashCode = (code) =>
  crypto.createHmac("sha256", process.env.JWT_SECRET || "").update(normalizeCode(code)).digest("hex");

const hashesMatch = (stored, code) => {
  const expected = hashCode(code);
  if (stored.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(stored), Buffer.from(expected));
};

const assertPurpose = (purpose) => {
  if (!PURPOSES.has(purpose)) throw new AppError("Propósito de código inválido", 400, "invalid_purpose");
};

async function issueCode(db, user, purpose) {
  assertPurpose(purpose);
  const { rows: recent } = await db(
    `SELECT COUNT(*)::int AS count
     FROM public.email_otp_codes
     WHERE uid = $1 AND purpose = $2 AND created_at > now() - interval '${SEND_WINDOW}'`,
    [user.uid, purpose]
  );
  if (recent[0].count >= MAX_SENDS) {
    throw new AppError(
      "Demasiados códigos solicitados. Intenta de nuevo en 15 minutos",
      429,
      "email_otp_rate_limited"
    );
  }

  await db(
    "UPDATE public.email_otp_codes SET used = true WHERE uid = $1 AND purpose = $2 AND used = false",
    [user.uid, purpose]
  );

  const code = String(crypto.randomInt(100000, 1000000));
  const { rows } = await db(
    `INSERT INTO public.email_otp_codes (uid, purpose, code_hash, expires_at)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [user.uid, purpose, hashCode(code), new Date(Date.now() + CODE_TTL_MS)]
  );

  const delivery = await sendLoginOtpEmail({
    email: user.email,
    code,
    firstName: user.first_name,
    purpose,
  });

  if (delivery.status === "unavailable") {
    await db("DELETE FROM public.email_otp_codes WHERE id = $1", [rows[0].id]);
    throw new AppError(
      "El envío de correos no está configurado. Contacta a soporte",
      503,
      "email_unavailable"
    );
  }
  if (delivery.status === "error") {
    await db("DELETE FROM public.email_otp_codes WHERE id = $1", [rows[0].id]);
    throw new AppError("No se pudo enviar el código por correo", 502, "email_send_failed");
  }

  return {
    sent: true,
    expires_in: Math.floor(CODE_TTL_MS / 1000),
    ...(delivery.status === "dev" ? { dev_code: code } : {}),
  };
}

async function verifyCode(db, uid, purpose, code) {
  assertPurpose(purpose);
  const normalized = normalizeCode(code);
  if (!/^\d{6}$/.test(normalized)) {
    throw new AppError("Código de email inválido o expirado", 403, "email_otp_invalid");
  }

  const { rows } = await db(
    `SELECT id, code_hash, attempts
     FROM public.email_otp_codes
     WHERE uid = $1 AND purpose = $2 AND used = false AND expires_at > now()
     ORDER BY created_at DESC
     LIMIT 1`,
    [uid, purpose]
  );
  if (!rows.length) {
    throw new AppError("Código de email inválido o expirado", 403, "email_otp_invalid");
  }

  const record = rows[0];
  if (record.attempts >= MAX_ATTEMPTS) {
    throw new AppError(
      "Demasiados intentos. Solicita un código nuevo",
      429,
      "email_otp_too_many_attempts"
    );
  }

  if (!hashesMatch(record.code_hash, normalized)) {
    const { rows: updated } = await db(
      "UPDATE public.email_otp_codes SET attempts = attempts + 1 WHERE id = $1 RETURNING attempts",
      [record.id]
    );
    if (updated[0]?.attempts >= MAX_ATTEMPTS) {
      throw new AppError(
        "Demasiados intentos. Solicita un código nuevo",
        429,
        "email_otp_too_many_attempts"
      );
    }
    throw new AppError("Código de email inválido o expirado", 403, "email_otp_invalid");
  }

  const { rows: consumed } = await db(
    "UPDATE public.email_otp_codes SET used = true WHERE id = $1 AND used = false RETURNING id",
    [record.id]
  );
  if (!consumed.length) {
    throw new AppError("Código de email inválido o expirado", 403, "email_otp_invalid");
  }
  return true;
}

async function clearCodes(db, uid) {
  await db("DELETE FROM public.email_otp_codes WHERE uid = $1", [uid]);
}

export { issueCode, verifyCode, clearCodes, CODE_TTL_MS, MAX_ATTEMPTS };
export default { issueCode, verifyCode, clearCodes, CODE_TTL_MS, MAX_ATTEMPTS };
