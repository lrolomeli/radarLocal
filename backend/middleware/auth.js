import crypto from "crypto";
import jwt from "jsonwebtoken";
import { isSuspended } from "../src/services/suspension.js";

const JWT_SECRET = process.env.JWT_SECRET;
const SUPER_KEY_HEADER = "x-super-key";

const superKeyMatches = (provided) => {
  const expected = process.env.SUPER_ADMIN_SECURITY_KEY;
  if (!expected || typeof provided !== "string" || !provided) return false;
  const providedHash = crypto.createHash("sha256").update(provided).digest();
  const expectedHash = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(providedHash, expectedHash);
};

const requireSuperKey = (req, res, next) => {
  if (!process.env.SUPER_ADMIN_SECURITY_KEY) {
    return res.status(500).json({
      error: "La clave de seguridad del super admin no está configurada",
      code: "super_key_not_configured",
    });
  }
  const provided = req.headers[SUPER_KEY_HEADER];
  if (!provided) {
    return res.status(403).json({
      error: "Clave de seguridad del super admin requerida",
      code: "super_key_required",
    });
  }
  if (!superKeyMatches(provided)) {
    return res.status(403).json({
      error: "Clave de seguridad del super admin inválida",
      code: "super_key_invalid",
    });
  }
  next();
};

const requireSuperKeyForMutations = (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  return requireSuperKey(req, res, next);
};

const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized: No token provided" });
  }
  try {
    const token = authHeader.split("Bearer ")[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = { uid: decoded.uid, email: decoded.email };
    next();
  } catch (error) {
    return res.status(401).json({ error: "Unauthorized: Invalid token" });
  }
};

const authenticateOptional = (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return next();
  try {
    const token = authHeader.split("Bearer ")[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = { uid: decoded.uid, email: decoded.email };
  } catch {
    // Un token inválido no bloquea los endpoints públicos.
  }
  next();
};

const requireSuperAdmin = async (req, res, next) => {
  try {
    const { rows } = await req.db(
      "SELECT is_super_admin FROM public.users WHERE uid = $1",
      [req.user.uid]
    );
    if (!rows.length || !rows[0].is_super_admin) {
      return res.status(403).json({ error: "Forbidden: super admin required" });
    }
    next();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const requireBusinessAdmin = async (req, res, next) => {
  try {
    const businessId = req.params.businessId || req.params.id;
    if (!businessId) {
      return res.status(400).json({ error: "businessId required" });
    }
    const { rows } = await req.db(
      `SELECT 1 FROM public.business_members
       WHERE user_id = (SELECT uid FROM public.users WHERE uid = $1)
       AND business_id = $2 AND role = 'admin'`,
      [req.user.uid, businessId]
    );
    if (!rows.length) {
      return res.status(403).json({ error: "Forbidden: business admin required" });
    }
    req.businessId = parseInt(businessId);
    next();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const isSuperAdmin = async (db, uid) => {
  const { rows } = await db("SELECT is_super_admin FROM public.users WHERE uid = $1", [uid]);
  return Boolean(rows[0]?.is_super_admin);
};

const requireBusinessAccess = async (req, res, next) => {
  try {
    const businessId = req.params.id || req.params.businessId;
    if (!businessId || !/^\d+$/.test(String(businessId))) {
      return res.status(400).json({ error: "businessId inválido" });
    }
    const { rows } = await req.db(
      `SELECT 1
       FROM public.users u
       LEFT JOIN public.business_members m
         ON m.user_id = u.uid AND m.business_id = $2 AND m.role = 'admin'
       WHERE u.uid = $1 AND (u.is_super_admin = true OR m.business_id IS NOT NULL)`,
      [req.user.uid, businessId]
    );
    if (!rows.length) {
      return res.status(403).json({ error: "Forbidden: business admin required" });
    }
    req.businessId = parseInt(businessId);
    next();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const requireDriver = async (req, res, next) => {
  try {
    const { rows } = await req.db(
      "SELECT active FROM public.drivers WHERE user_id = $1",
      [req.user.uid]
    );
    if (!rows.length || !rows[0].active) {
      return res.status(403).json({ error: "Forbidden: active driver required" });
    }
    next();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const requireNotSuspended = async (req, res, next) => {
  try {
    if (!req.user) return next();
    const { rows } = await req.db(
      "SELECT suspended, suspension_reason, suspended_until, suspended_permanent FROM public.users WHERE uid = $1",
      [req.user.uid]
    );
    const user = rows[0];
    if (isSuspended(user)) {
      return res.status(403).json({
        error: "suspended",
        reason: user.suspension_reason || "Tu cuenta ha sido suspendida",
      });
    }
    next();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export {
  authenticate,
  authenticateOptional,
  requireSuperAdmin,
  requireSuperKey,
  requireSuperKeyForMutations,
  requireBusinessAdmin,
  requireBusinessAccess,
  requireDriver,
  requireNotSuspended,
  isSuperAdmin,
  JWT_SECRET,
};
export default {
  authenticate,
  authenticateOptional,
  requireSuperAdmin,
  requireSuperKey,
  requireSuperKeyForMutations,
  requireBusinessAdmin,
  requireBusinessAccess,
  requireDriver,
  requireNotSuspended,
  isSuperAdmin,
  JWT_SECRET,
};
