import bcrypt from "bcryptjs";
import totpService from "./totpService.js";
import emailOtpService from "./emailOtpService.js";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "../errors/AppError.js";
import userRepo from "../repositories/userRepository.js";

const maskEmail = (email) => {
  const value = String(email || "");
  const at = value.indexOf("@");
  if (at <= 0) return "";
  const visible = value.slice(0, Math.min(2, at));
  return `${visible}***${value.slice(at)}`;
};

async function securityStatus(db, uid) {
  const user = await userRepo.findByUid(db, uid);
  if (!user) throw new NotFoundError("Usuario no encontrado");
  return {
    totp: {
      enabled: Boolean(user.totp_enabled),
      pending: Boolean(user.totp_secret && !user.totp_enabled),
    },
    email: {
      enabled: Boolean(user.email_otp_enabled),
      verified: Boolean(user.email_verified),
      address: maskEmail(user.email),
    },
  };
}

async function totpStatus(db, uid) {
  const user = await userRepo.findByUid(db, uid);
  return {
    enabled: Boolean(user?.totp_enabled),
    pending: Boolean(user?.totp_secret && !user?.totp_enabled),
  };
}

async function setupTotp(db, uid) {
  const user = await userRepo.findByUid(db, uid);
  if (!user) throw new NotFoundError("Usuario no encontrado");
  if (user.totp_enabled) {
    throw new ConflictError("El TOTP ya está activo", "totp_already_enabled");
  }

  const secret = totpService.generateSecret();
  await userRepo.setTotp(db, uid, { secret, enabled: false });
  const otpauthUrl = totpService.keyUri(secret, user.email || user.phone);
  const qr = await totpService.qrDataUrl(otpauthUrl);
  return { otpauth_url: otpauthUrl, qr, secret };
}

async function confirmTotp(db, uid, token) {
  const user = await userRepo.findByUid(db, uid);
  if (!user?.totp_secret) {
    throw new ValidationError("Primero genera tu TOTP", "totp_not_setup");
  }
  if (!totpService.verify(token, user.totp_secret)) {
    throw new ForbiddenError("Código TOTP inválido", "totp_invalid");
  }
  await userRepo.setTotp(db, uid, { enabled: true });
  return { enabled: true };
}

async function disableTotp(db, uid, token) {
  const user = await userRepo.findByUid(db, uid);
  if (!user) throw new NotFoundError("Usuario no encontrado");
  if (!user.totp_enabled || !user.totp_secret) {
    throw new ForbiddenError("El TOTP no está configurado", "totp_not_configured");
  }
  if (!totpService.verify(token, user.totp_secret)) {
    throw new ForbiddenError("Código TOTP inválido", "totp_invalid");
  }
  await userRepo.setTotp(db, uid, { secret: null, enabled: false });
  return { enabled: false };
}

async function changePassword(db, uid, currentPassword, newPassword) {
  const user = await userRepo.findByUid(db, uid);
  if (!user) throw new NotFoundError("Usuario no encontrado");
  if (!currentPassword || !newPassword) {
    throw new ValidationError("La contraseña actual y la nueva son requeridas");
  }
  if (String(newPassword).length < 6) {
    throw new ValidationError("La nueva contraseña debe tener al menos 6 caracteres");
  }
  if (String(newPassword).length > 128) {
    throw new ValidationError("La nueva contraseña no puede exceder 128 caracteres");
  }
  if (!user.password_hash) {
    throw new ValidationError("Tu cuenta no tiene una contraseña configurada", "password_not_set");
  }
  if (!(await bcrypt.compare(String(currentPassword), user.password_hash))) {
    throw new ValidationError("La contraseña actual no es correcta", "invalid_current_password");
  }
  if (await bcrypt.compare(String(newPassword), user.password_hash)) {
    throw new ValidationError(
      "La nueva contraseña debe ser diferente a la actual",
      "password_unchanged"
    );
  }

  const passwordHash = await bcrypt.hash(String(newPassword), 10);
  await userRepo.updatePassword(db, uid, passwordHash);
  return { message: "Contraseña actualizada" };
}

async function resetUserSecondFactor(db, actorUid, uid) {
  if (uid === actorUid) {
    throw new ForbiddenError("No puedes resetear tu propio segundo factor", "cannot_reset_self");
  }
  const user = await userRepo.findByUid(db, uid);
  if (!user) throw new NotFoundError("Usuario no encontrado");
  if (user.is_super_admin) {
    throw new ForbiddenError(
      "No se puede resetear el segundo factor de un super admin desde el panel",
      "cannot_reset_super_admin_totp"
    );
  }
  await userRepo.setTotp(db, uid, { secret: null, enabled: false });
  await userRepo.setEmailOtp(db, uid, false);
  await emailOtpService.clearCodes(db, uid);
  return { reset: true, uid };
}

async function enableEmailOtp(db, uid) {
  const user = await userRepo.findByUid(db, uid);
  if (!user) throw new NotFoundError("Usuario no encontrado");
  if (!user.email_verified || !user.email) {
    throw new ForbiddenError("Verifica tu correo antes de activar esta opción", "email_not_verified");
  }
  if (user.email_otp_enabled) {
    throw new ConflictError("El código por email ya está activo", "email_otp_already_enabled");
  }
  await userRepo.setEmailOtp(db, uid, true);
  return { enabled: true };
}

async function sendEmailOtpDisableCode(db, uid) {
  const user = await userRepo.findByUid(db, uid);
  if (!user) throw new NotFoundError("Usuario no encontrado");
  if (!user.email_otp_enabled) {
    throw new ForbiddenError("El código por email no está activo", "email_otp_not_enabled");
  }
  return emailOtpService.issueCode(db, user, "disable");
}

async function disableEmailOtp(db, uid, code) {
  const user = await userRepo.findByUid(db, uid);
  if (!user) throw new NotFoundError("Usuario no encontrado");
  if (!user.email_otp_enabled) {
    throw new ForbiddenError("El código por email no está activo", "email_otp_not_enabled");
  }
  await emailOtpService.verifyCode(db, uid, "disable", code);
  await userRepo.setEmailOtp(db, uid, false);
  await emailOtpService.clearCodes(db, uid);
  return { enabled: false };
}

export {
  securityStatus,
  totpStatus,
  setupTotp,
  confirmTotp,
  disableTotp,
  enableEmailOtp,
  sendEmailOtpDisableCode,
  disableEmailOtp,
  changePassword,
  resetUserSecondFactor,
};
export default {
  securityStatus,
  totpStatus,
  setupTotp,
  confirmTotp,
  disableTotp,
  enableEmailOtp,
  sendEmailOtpDisableCode,
  disableEmailOtp,
  changePassword,
  resetUserSecondFactor,
};
