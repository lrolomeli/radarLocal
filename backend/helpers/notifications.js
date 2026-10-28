import crypto from "crypto";
import nodemailer from "nodemailer";

const getTransporter = () => {
  if (!process.env.SMTP_USER) return null;
  const auth = { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS };
  const host = process.env.SMTP_HOST;
  if (host) {
    const port = Number(process.env.SMTP_PORT) || 587;
    return nodemailer.createTransport({ host, port, secure: port === 465, auth });
  }
  return nodemailer.createTransport({ service: "gmail", auth });
};

const emailTransporter = getTransporter();

const appName = () => process.env.APP_NAME || "Aytencargo";

const mailFrom = () => process.env.MAIL_FROM || process.env.SMTP_USER || "";
const mailReplyTo = () => process.env.MAIL_REPLY_TO || "";

const sendPhoneVerification = async (phone) => {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const vsid = process.env.TWILIO_VERIFY_SERVICE_SID;
  if (sid && token && vsid) {
    const e164 = phone.startsWith("+") ? phone : `+52${phone}`;
    const auth = `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`;
    const res = await fetch(
      `https://verify.twilio.com/v2/Services/${vsid}/Verifications`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: auth,
        },
        body: new URLSearchParams({ To: e164, Channel: "sms" }),
      }
    );
    const data = await res.json();
    if (!res.ok || (data.status !== "pending" && data.status !== "approved")) {
      const reason = data.code ? `(${data.code}) ${data.message}` : `HTTP ${res.status}`;
      console.error(`[Twilio Verify] Rejected — sid=${data.sid || "n/a"} to=${e164} ${reason}`);
      throw new Error(`Twilio Verify: ${reason}`);
    }
    console.log(`[Twilio Verify] sid=${data.sid} to=${e164} channel=${data.channel} status=${data.status}`);
    return null;
  }
  const code = crypto.randomInt(100000, 1000000).toString();
  console.log(`[Phone OTP] Phone: ${phone} | Code: ${code} | (Twilio not configured — use this code for testing)`);
  return code;
};

const checkPhoneVerification = async (phone, code) => {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const vsid = process.env.TWILIO_VERIFY_SERVICE_SID;
  if (!sid || !token || !vsid) return null;
  try {
    const e164 = phone.startsWith("+") ? phone : `+52${phone}`;
    const auth = `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`;
    const res = await fetch(
      `https://verify.twilio.com/v2/Services/${vsid}/VerificationCheck`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: auth,
        },
        body: new URLSearchParams({ To: e164, Code: code }),
      }
    );
    if (!res.ok) return false;
    const data = await res.json();
    return data.status === "approved";
  } catch (err) {
    console.error("Phone verification check error:", err.message);
    return false;
  }
};

const sendVerificationEmail = async (db, { email, uid, firstName, lastName, recipientName }) => {
  if (!email) return;
  const verifyToken = crypto.randomBytes(32).toString("hex");
  await db(
    "INSERT INTO email_verifications (uid, email, token, expires_at) VALUES ($1, $2, $3, $4)",
    [uid, email, verifyToken, new Date(Date.now() + 24 * 60 * 60 * 1000)]
  );
  const appUrl = process.env.APP_URL || `http://localhost:${process.env.PORT || 5000}`;
  const verifyLink = `${appUrl}/verify-email/${verifyToken}`;
  const fullName = firstName || lastName || recipientName || "cliente";
  const name = appName();

  if (!emailTransporter) {
    if (process.env.NODE_ENV !== "production") {
      console.log(`[Email verify] ${email} | Link: ${verifyLink} | (SMTP not configured)`);
    }
    return;
  }

  const replyTo = mailReplyTo();
  const mail = {
    from: `"${name}" <${mailFrom()}>`,
    to: email,
    ...(replyTo ? { replyTo } : {}),
    subject: `Verifica tu cuenta en ${name}`,
    text: `¡Hola ${fullName}!\n\nGracias por registrarte en ${name}.\n\nPara verificar tu cuenta, haz clic en este enlace:\n${verifyLink}\n\nEste enlace expira en 24 horas.\n\nSi no creaste esta cuenta, ignora este mensaje.\n\n${name}`,
    html: `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px;"><h1 style="color:#16A34A;font-size:24px;">Verifica tu cuenta</h1><p style="color:#374151;">Hola <strong>${fullName}</strong>,</p><p style="color:#374151;">Gracias por registrarte en <strong>${name}</strong>.</p><div style="text-align:center;margin:32px 0;"><a href="${verifyLink}" style="display:inline-block;padding:14px 28px;background:#16A34A;color:#fff;border-radius:12px;text-decoration:none;font-weight:700;font-size:16px;">Verificar cuenta →</a></div><p style="color:#6b7280;font-size:13px;">Este enlace expira en 24 horas.</p><p style="color:#9ca3af;font-size:12px;margin-top:24px;">— ${name}</p></div>`,
  };
  emailTransporter.sendMail(mail).catch((err) => console.error("Error sending verification email:", err.message));
};

const sendLoginOtpEmail = async ({ email, code, firstName, purpose = "login" }) => {
  if (!email) return { status: "skipped" };
  const name = appName();
  const action = purpose === "disable" ? "desactivar el segundo factor" : "iniciar sesión";
  const fullName = firstName || "cliente";

  if (!emailTransporter) {
    if (process.env.NODE_ENV === "production") return { status: "unavailable" };
    console.log(`[Email OTP] ${email} | Code: ${code} | purpose=${purpose} | (SMTP not configured)`);
    return { status: "dev", code };
  }

  const replyTo = mailReplyTo();
  const mail = {
    from: `"${name}" <${mailFrom()}>`,
    to: email,
    ...(replyTo ? { replyTo } : {}),
    subject: `Tu código para ${action} en ${name}`,
    text: `Hola ${fullName}.\n\nTu código para ${action} en ${name} es: ${code}\n\nExpira en 10 minutos y solo puede usarse una vez.\n\nSi no solicitaste este código, ignora este mensaje.\n\n${name}`,
    html: `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px;"><h1 style="color:#16A34A;font-size:24px;">Tu código de acceso</h1><p style="color:#374151;">Hola <strong>${fullName}</strong>,</p><p style="color:#374151;">Usa este código para ${action}:</p><div style="text-align:center;margin:28px 0;padding:16px;background:#F3F4F6;border-radius:12px;"><span style="font-size:32px;letter-spacing:8px;font-weight:700;color:#111827;">${code}</span></div><p style="color:#6b7280;font-size:13px;">Expira en 10 minutos y solo puede usarse una vez.</p><p style="color:#9ca3af;font-size:12px;margin-top:24px;">Si no solicitaste este código, ignora este mensaje.</p><p style="color:#9ca3af;font-size:12px;">— ${name}</p></div>`,
  };

  try {
    await emailTransporter.sendMail(mail);
    return { status: "sent" };
  } catch (err) {
    console.error("Error sending login OTP email:", err.message);
    return { status: "error", error: err.message };
  }
};

export {
  getTransporter,
  emailTransporter,
  sendPhoneVerification,
  checkPhoneVerification,
  sendVerificationEmail,
  sendLoginOtpEmail,
  mailFrom,
  mailReplyTo,
};
export default {
  getTransporter,
  emailTransporter,
  sendPhoneVerification,
  checkPhoneVerification,
  sendVerificationEmail,
  sendLoginOtpEmail,
  mailFrom,
  mailReplyTo,
};