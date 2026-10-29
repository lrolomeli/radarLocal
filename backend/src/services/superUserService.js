import { clampDriverLevel, pointsForLevel } from "../../helpers/driverReputation.js";
import { ForbiddenError, NotFoundError, ValidationError } from "../errors/AppError.js";
import userRepo from "../repositories/userRepository.js";
import businessRepo from "../repositories/businessRepository.js";
import driverRepo from "../repositories/driverRepository.js";
import settingsRepo from "../repositories/settingsRepository.js";

const toNum = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
};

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
  driver_requested: Boolean(user.driver_requested),
  driver_requested_at: user.driver_requested_at,
});

async function listUsers(db, { search } = {}) {
  const rows = await userRepo.listAll(db, { search });
  return rows.map((row) => ({
    ...publicUser(row),
    businesses: row.businesses || [],
    driver:
      row.driver_active === null || row.driver_active === undefined
        ? null
        : {
            active: row.driver_active,
            is_available: row.driver_available,
            base_latitude: row.driver_base_latitude,
            base_longitude: row.driver_base_longitude,
            level: clampDriverLevel(row.driver_level),
            rating_average:
              row.driver_rating_average === null || row.driver_rating_average === undefined
                ? null
                : Number(row.driver_rating_average),
            rating_count: Number(row.driver_rating_count) || 0,
            level_points: Number(row.driver_level_points) || 0,
          },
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
  const driver = await driverRepo.findByUserId(db, uid);

  return {
    ...publicUser(user),
    businesses,
    driver: driver
      ? {
          active: driver.active,
          is_available: driver.is_available,
          base_latitude: driver.base_latitude,
          base_longitude: driver.base_longitude,
          level: clampDriverLevel(driver.level),
          rating_average:
            driver.rating_average === null || driver.rating_average === undefined
              ? null
              : Number(driver.rating_average),
          rating_count: Number(driver.rating_count) || 0,
          level_points: Number(driver.level_points) || 0,
        }
      : null,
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

async function makeDriver(db, uid, { active = true, base_latitude, base_longitude }) {
  const user = await userRepo.findByUid(db, uid);
  if (!user) throw new NotFoundError("Usuario no encontrado");

  const lat = toNum(base_latitude);
  const lng = toNum(base_longitude);
  const existing = await driverRepo.findByUserId(db, uid);

  if (!existing) {
    await driverRepo.upsert(db, uid, {
      active: active !== false,
      is_available: false,
      base_latitude: lat,
      base_longitude: lng,
    });
  } else {
    if (active !== undefined) await driverRepo.setActive(db, uid, active !== false);
    if (lat !== null || lng !== null) {
      const fields = {};
      if (lat !== null) fields.base_latitude = lat;
      if (lng !== null) fields.base_longitude = lng;
      await driverRepo.updateAvailability(db, uid, fields);
    }
  }

  if (active !== false) await userRepo.setDriverRequested(db, uid, false);

  return getUser(db, uid);
}

async function setDriverLevel(db, uid, { level }) {
  const existing = await driverRepo.findByUserId(db, uid);
  if (!existing) throw new NotFoundError("El usuario no es repartidor", "not_a_driver");

  const config = await settingsRepo.getDriverConfig(db);
  const parsed = Number(level);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > config.maxLevel) {
    throw new ValidationError(
      `El nivel debe ser un entero entre 0 y ${config.maxLevel}`,
      "invalid_level"
    );
  }

  const safe = clampDriverLevel(parsed);
  await driverRepo.setLevelProgress(db, uid, pointsForLevel(safe), safe);
  return getUser(db, uid);
}

async function dismissDriverRequest(db, uid) {
  const user = await userRepo.findByUid(db, uid);
  if (!user) throw new NotFoundError("Usuario no encontrado");
  await userRepo.setDriverRequested(db, uid, false);
  return getUser(db, uid);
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
  makeDriver,
  setDriverLevel,
  dismissDriverRequest,
  setUserSuspension,
  deleteUser,
};
export default {
  listUsers,
  getUser,
  assignBusiness,
  removeBusiness,
  promote,
  makeDriver,
  setDriverLevel,
  dismissDriverRequest,
  setUserSuspension,
  deleteUser,
};
