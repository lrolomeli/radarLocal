import { ForbiddenError, NotFoundError, ValidationError } from "../errors/AppError.js";
import userRepo from "../repositories/userRepository.js";
import businessRepo from "../repositories/businessRepository.js";

const publicUser = (user) => ({
  uid: user.uid,
  phone: user.phone,
  email: user.email,
  first_name: user.first_name,
  last_name: user.last_name,
  is_super_admin: user.is_super_admin,
  suspended: user.suspended,
  suspension_reason: user.suspension_reason,
  suspended_until: user.suspended_until,
  suspended_permanent: user.suspended_permanent,
  email_verified: user.email_verified,
  totp_enabled: user.totp_enabled,
  email_otp_enabled: Boolean(user.email_otp_enabled),
  created_at: user.created_at,
});

async function listUsers(db, { search } = {}) {
  const rows = await userRepo.listAll(db, { search });
  return rows.map((row) => ({
    ...publicUser(row),
    businesses: row.businesses || [],
  }));
}

async function getUser(db, uid) {
  const user = await userRepo.findByUid(db, uid);
  if (!user) throw new NotFoundError("Usuario no encontrado");

  const { rows: businesses } = await db(
    `SELECT b.id, b.name, b.slug, m.role
     FROM business_members m
     JOIN businesses b ON b.id = m.business_id
     WHERE m.user_id = $1
     ORDER BY b.name`,
    [uid]
  );

  return {
    ...publicUser(user),
    businesses,
  };
}

async function assignBusiness(db, uid, { business_id }) {
  const business = await businessRepo.findById(db, business_id);
  if (!business) throw new NotFoundError("Negocio no encontrado");
  await businessRepo.addMember(db, business.id, uid, "admin");
  return getUser(db, uid);
}

async function removeBusiness(db, uid, { business_id }) {
  const removed = await businessRepo.removeMember(db, business_id, uid);
  if (!removed) throw new NotFoundError("El usuario no está asignado a ese negocio");
  return getUser(db, uid);
}

async function promote(db, uid, { business_id }) {
  if (!business_id) {
    throw new ValidationError("Selecciona el negocio a asignar", "business_required");
  }
  return assignBusiness(db, uid, { business_id });
}

async function setUserSuspension(db, actorUid, uid, { suspended, reason, permanent, until } = {}) {
  if (uid === actorUid) {
    throw new ForbiddenError("No puedes suspender tu propia cuenta", "cannot_suspend_self");
  }

  const user = await userRepo.findByUid(db, uid);
  if (!user) throw new NotFoundError("Usuario no encontrado");
  if (user.is_super_admin) {
    throw new ForbiddenError(
      "No se puede suspender a otro super admin",
      "cannot_suspend_super_admin"
    );
  }

  if (suspended !== true) {
    await userRepo.setAccountSuspension(db, uid, {
      suspended: false,
      reason: null,
      until: null,
      permanent: false,
    });
    return getUser(db, uid);
  }

  const text = String(reason || "").trim();
  if (text.length < 3) {
    throw new ValidationError("Describe el motivo de la suspensión", "reason_required");
  }

  const isPermanent = permanent === true;
  let untilDate = null;
  if (!isPermanent) {
    untilDate = until ? new Date(until) : null;
    if (!untilDate || Number.isNaN(untilDate.getTime()) || untilDate <= new Date()) {
      throw new ValidationError("Selecciona una fecha futura", "invalid_until");
    }
  }

  await userRepo.setAccountSuspension(db, uid, {
    suspended: true,
    reason: text,
    until: isPermanent ? null : untilDate.toISOString(),
    permanent: isPermanent,
  });

  return getUser(db, uid);
}

async function deleteUser(db, actorUid, uid) {
  if (uid === actorUid) {
    throw new ForbiddenError("No puedes eliminar tu propia cuenta", "cannot_delete_self");
  }

  const { rows } = await db(
    "SELECT uid, is_super_admin FROM users WHERE uid = $1 FOR UPDATE",
    [uid]
  );
  if (!rows.length) throw new NotFoundError("Usuario no encontrado");
  if (rows[0].is_super_admin) {
    throw new ForbiddenError(
      "No se puede eliminar a otro super admin",
      "cannot_delete_super_admin"
    );
  }

  await db("DELETE FROM orders WHERE user_id = $1 OR driver_id = $1", [uid]);
  await db("DELETE FROM users WHERE uid = $1", [uid]);

  return { deleted: true, uid };
}

export {
  listUsers,
  getUser,
  assignBusiness,
  removeBusiness,
  promote,
  setUserSuspension,
  deleteUser,
};
export default {
  listUsers,
  getUser,
  assignBusiness,
  removeBusiness,
  promote,
  setUserSuspension,
  deleteUser,
};
