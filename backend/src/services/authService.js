import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../../middleware/auth.js";
import { reputationLevel, reputationLimit, reputationProgress } from "../../helpers/reputation.js";
import userRepo from "../repositories/userRepository.js";
import phoneVerificationRepo from "../repositories/phoneVerificationRepository.js";
import settingsRepo from "../repositories/settingsRepository.js";
import couponService from "./couponService.js";
import totpService from "./totpService.js";
import emailOtpService from "./emailOtpService.js";
import legalService from "./legalService.js";
import { normalizePhone } from "../utils/phone.js";

import {
  UnauthorizedError,
  ForbiddenError,
  ValidationError,
  NotFoundError,
  ConflictError,
} from "../errors/AppError.js";

const SECOND_FACTOR_SCOPE = "second_factor";
const SECOND_FACTOR_TICKET_TTL = "10m";

const maskEmail = (email) => {
  const value = String(email || "");
  const at = value.indexOf("@");
  if (at <= 0) return "";
  return `${value.slice(0, Math.min(2, at))}***${value.slice(at)}`;
};

const getSecondFactorMethods = (user) => {
  const methods = [];
  if (user.totp_enabled && user.totp_secret) methods.push("totp");
  if (user.email_otp_enabled && user.email_verified && user.email) methods.push("email");
  return methods;
};

const appUrl = () => process.env.APP_URL || `http://localhost:${process.env.PORT || 5000}`;

async function checkPhone(db, phone) {
  const digits = normalizePhone(phone);
  if (!digits || digits.length !== 10) {
    throw new ValidationError("El teléfono debe tener 10 dígitos");
  }
  const existing = await userRepo.findByPhone(db, digits);
  return { exists: !!existing };
}

async function register(db, payload, meta = {}) {
  const { email, password, first_name, last_name, phone, phone_token } = payload;
  legalService.assertAccepted(payload, "client_terms");

  const normalizedPhone = normalizePhone(phone);
  if (!normalizedPhone || normalizedPhone.length !== 10) {
    throw new ValidationError("El teléfono debe tener 10 dígitos");
  }

  if (!phone_token) {
    throw new ValidationError("Token de verificación de teléfono requerido");
  }
  const vt = await phoneVerificationRepo.findByToken(db, phone_token);
  if (!vt || !vt.verified) {
    throw new ValidationError("Teléfono no verificado");
  }
  if (vt.phone !== normalizedPhone) {
    throw new ValidationError("El token no corresponde a este teléfono");
  }
  if (new Date() > new Date(vt.expires_at)) {
    throw new ValidationError("El token de verificación ha expirado");
  }

  const existingVoice = await userRepo.findByPhone(db, normalizedPhone);
  if (existingVoice) throw new ConflictError("Este teléfono ya está registrado");

  if (!email || !email.trim()) {
    throw new ValidationError("El email es requerido");
  }
  const emailLower = email.toLowerCase().trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLower)) {
    throw new ValidationError("Email inválido");
  }
  const existingEmail = await userRepo.findByEmail(db, emailLower);
  if (existingEmail) throw new ConflictError("Este email ya está registrado");

  if (!password || password.length < 6) {
    throw new ValidationError("La contraseña es requerida (mínimo 6 caracteres)");
  }
  const passwordHash = await bcrypt.hash(password, 10);

  const uid = `local_${crypto.randomBytes(16).toString("hex")}`;

  await userRepo.create(db, {
    uid,
    email: emailLower,
    passwordHash,
    firstName: first_name || "",
    lastName: last_name || "",
    phone: normalizedPhone,
  });

  await legalService.record(db, {
    userId: uid,
    document: "client_terms",
    context: "register",
    subjectType: "user",
    subjectId: uid,
    ...meta,
  });
  await legalService.record(db, {
    userId: uid,
    document: "privacy",
    context: "register",
    subjectType: "user",
    subjectId: uid,
    ...meta,
  });

  const welcomeRedemption = await couponService.grantWelcome(db, uid);
  const welcome = welcomeRedemption
    ? { code: welcomeRedemption.code, description: welcomeRedemption.description || "" }
    : null;
  const token = jwt.sign({ uid, email: emailLower }, JWT_SECRET, { expiresIn: "7d" });

  return {
    token,
    uid,
    email: emailLower,
    first_name: first_name || "",
    last_name: last_name || "",
    phone: normalizedPhone,
    email_verified: false,
    is_super_admin: false,
    driver_requested: false,
    welcome_coupon: welcome,
    roles: { businesses: [], driver: false },
    requires_email_verification: true,
  };
}

async function login(db, identifier, password) {
  if (!identifier || !password) {
    throw new UnauthorizedError("Credenciales incorrectas");
  }
  const isEmail = identifier.includes("@");
  let user = null;
  if (isEmail) {
    const emailLower = identifier.toLowerCase().trim();
    user = await userRepo.findByEmail(db, emailLower);
  } else {
    const digits = normalizePhone(identifier);
    if (!digits || digits.length !== 10) {
      throw new UnauthorizedError("Credenciales incorrectas");
    }
    user = await userRepo.findByPhone(db, digits);
  }

  if (!user || !user.password_hash) {
    throw new UnauthorizedError("Credenciales incorrectas");
  }
  if (!(await bcrypt.compare(password, user.password_hash))) {
    throw new UnauthorizedError("Credenciales incorrectas");
  }

  const methods = getSecondFactorMethods(user);
  if (methods.length) {
    const ticket = jwt.sign({ uid: user.uid, scope: SECOND_FACTOR_SCOPE }, JWT_SECRET, {
      expiresIn: SECOND_FACTOR_TICKET_TTL,
    });
    return {
      two_factor_required: true,
      ticket,
      methods,
      email_hint: methods.includes("email") ? maskEmail(user.email) : undefined,
    };
  }

  return buildLoginResponse(db, user);
}

async function buildLoginResponse(db, user) {
  const roles = await getUserRoles(db, user);

  const token = jwt.sign({ uid: user.uid, email: user.email }, JWT_SECRET, { expiresIn: "7d" });
  return {
    token,
    uid: user.uid,
    email: user.email,
    phone: user.phone,
    first_name: user.first_name,
    last_name: user.last_name,
    email_verified: user.email_verified,
    is_super_admin: user.is_super_admin,
    totp_enabled: Boolean(user.totp_enabled),
    email_otp_enabled: Boolean(user.email_otp_enabled),
    driver_requested: Boolean(user.driver_requested),
    reputation: await buildReputation(db, user),
    roles,
  };
}

async function loadSecondFactorTicket(db, ticket) {
  let decoded;
  try {
    decoded = jwt.verify(ticket, JWT_SECRET);
  } catch {
    throw new UnauthorizedError(
      "La verificación expiró. Inicia sesión de nuevo",
      "second_factor_ticket_invalid"
    );
  }
  if (decoded.scope !== SECOND_FACTOR_SCOPE || !decoded.uid) {
    throw new UnauthorizedError("Ticket inválido", "second_factor_ticket_invalid");
  }
  const user = await userRepo.findByUid(db, decoded.uid);
  if (!user) {
    throw new UnauthorizedError("Ticket inválido", "second_factor_ticket_invalid");
  }
  return user;
}

async function sendLoginEmailCode(db, ticket) {
  const user = await loadSecondFactorTicket(db, ticket);
  const methods = getSecondFactorMethods(user);
  if (!methods.includes("email")) {
    throw new ForbiddenError("El código por email no está disponible", "second_factor_method_not_available");
  }
  return emailOtpService.issueCode(db, user, "login");
}

async function loginWithFactor(db, ticket, method, code) {
  const user = await loadSecondFactorTicket(db, ticket);
  const methods = getSecondFactorMethods(user);
  if (!methods.includes(method)) {
    throw new ForbiddenError("Método de verificación no disponible", "second_factor_method_not_available");
  }

  if (method === "totp") {
    if (!totpService.verify(code, user.totp_secret)) {
      throw new ForbiddenError("Código TOTP inválido", "totp_invalid");
    }
  } else if (method === "email") {
    await emailOtpService.verifyCode(db, user.uid, "login", code);
  } else {
    throw new UnauthorizedError("Método de verificación inválido", "invalid_second_factor_method");
  }

  return buildLoginResponse(db, user);
}

async function loginWithTotp(db, ticket, code) {
  return loginWithFactor(db, ticket, "totp", code);
}

async function getUserRoles(db, user) {
  const businesses = [];
  if (user.is_super_admin) {
    const { rows } = await db(
      `SELECT b.id, b.slug, b.name, b.logo FROM public.businesses b WHERE b.active = true ORDER BY b.name`
    );
    for (const b of rows) businesses.push({ id: b.id, slug: b.slug, name: b.name, logo: b.logo, role: "super" });
  } else {
    const { rows } = await db(
      `SELECT b.id, b.slug, b.name, b.logo, b.active, b.publication_requested_at,
              b.published_at, bm.role
       FROM public.business_members bm
       JOIN public.businesses b ON b.id = bm.business_id
       WHERE bm.user_id = $1
       ORDER BY b.name`,
      [user.uid]
    );
    for (const b of rows) {
      businesses.push({
        id: b.id,
        slug: b.slug,
        name: b.name,
        logo: b.logo,
        active: b.active,
        publication_requested_at: b.publication_requested_at,
        published_at: b.published_at,
        role: b.role,
      });
    }
  }

  const { rows: driverRows } = await db(
    "SELECT active, is_available FROM public.drivers WHERE user_id = $1",
    [user.uid]
  );
  const driver = driverRows.length ? { active: driverRows[0].active, is_available: driverRows[0].is_available } : { active: false, is_available: false };

  return { businesses, driver };
}

async function verifyEmail(db, token) {
  const { rows } = await db(
    "SELECT uid, email, used, expires_at FROM public.email_verifications WHERE token = $1",
    [token]
  );
  if (!rows.length) throw new NotFoundError("Enlace inválido");
  if (rows[0].used) throw new ValidationError("Este enlace ya fue utilizado");
  if (new Date() > new Date(rows[0].expires_at)) throw new ValidationError("Este enlace ha expirado");
  await userRepo.setEmailVerified(db, rows[0].uid);
  await db("UPDATE public.email_verifications SET used = true WHERE token = $1", [token]);
  return `${appUrl()}/auth/login?verified=1`;
}

async function resendVerification(db, uid) {
  const user = await userRepo.findByUid(db, uid);
  if (!user) throw new NotFoundError("Usuario no encontrado");
  if (user.email_verified) throw new ValidationError("Tu cuenta ya está verificada");
  return user;
}

async function buildReputation(db, user) {
  const config = await settingsRepo.getReputationConfig(db);
  const points = Number(user.reputation_points) || 0;
  const level = reputationLevel(points, config);
  const progress = reputationProgress(points, config);
  const until = user.suspended_until ? new Date(user.suspended_until) : null;
  const permanent = Boolean(user.suspended_permanent);
  const suspended =
    Boolean(user.suspended) && (permanent || Boolean(until && until > new Date()));
  return {
    points,
    level,
    limit: reputationLimit(level, config),
    level_floor: progress.levelFloor,
    next_level_points: progress.nextLevelPoints,
    points_to_next_level: progress.pointsToNextLevel,
    negative_points: Number(user.reputation_negative_points) || 0,
    suspended,
    suspended_permanent: suspended && permanent,
    suspended_until: suspended && !permanent ? until : null,
    suspension_reason: suspended ? user.suspension_reason || null : null,
  };
}

async function getMe(db, uid) {
  const user = await userRepo.findByUid(db, uid);
  if (!user) throw new ForbiddenError("not_registered");
  const roles = await getUserRoles(db, user);
  return {
    uid: user.uid,
    email: user.email,
    phone: user.phone,
    first_name: user.first_name,
    last_name: user.last_name,
    email_verified: user.email_verified,
    is_super_admin: user.is_super_admin,
    totp_enabled: Boolean(user.totp_enabled),
    email_otp_enabled: Boolean(user.email_otp_enabled),
    driver_requested: Boolean(user.driver_requested),
    reputation: await buildReputation(db, user),
    roles,
  };
}

export {
  checkPhone,
  register,
  login,
  sendLoginEmailCode,
  loginWithFactor,
  loginWithTotp,
  verifyEmail,
  resendVerification,
  getMe,
};
export default {
  checkPhone,
  register,
  login,
  sendLoginEmailCode,
  loginWithFactor,
  loginWithTotp,
  verifyEmail,
  resendVerification,
  getMe,
};