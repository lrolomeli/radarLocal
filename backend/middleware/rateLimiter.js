import { rateLimit, MemoryStore } from "express-rate-limit";

const loadTestKey = process.env.LOAD_TEST_KEY;
const skipIfLoadTest = (req) => {
  if (!loadTestKey) return false;
  return req.headers["x-load-test-key"] === loadTestKey;
};

function createLimiter(windowMs, max, message) {
  return rateLimit({
    windowMs,
    max,
    skip: skipIfLoadTest,
    message: { error: message },
    standardHeaders: true,
    legacyHeaders: false,
    store: new MemoryStore(),
  });
}

// General API rate limit
let _apiLimiter = null;
const apiLimiter = (req, res, next) => {
  if (!_apiLimiter) _apiLimiter = createLimiter(15 * 60 * 1000, 1000, "Demasiadas solicitudes. Intenta de nuevo en unos minutos.");
  return _apiLimiter(req, res, next);
};

// Strict limit for auth endpoints
let _authLimiter = null;
const authLimiter = (req, res, next) => {
  if (!_authLimiter) _authLimiter = createLimiter(15 * 60 * 1000, 15, "Demasiados intentos. Intenta de nuevo en 15 minutos.");
  return _authLimiter(req, res, next);
};

// SMS/OTP — 5 attempts per IP per 24 hours
let _smsIpLimiter = null;
const smsIpLimiter = (req, res, next) => {
  if (!_smsIpLimiter) _smsIpLimiter = createLimiter(24 * 60 * 60 * 1000, 5, "Demasiadas solicitudes desde esta red. Intenta de nuevo en 24 horas.");
  return _smsIpLimiter(req, res, next);
};

// Eager init
function buildAll() {
  if (!_apiLimiter) _apiLimiter = createLimiter(15 * 60 * 1000, 1000, "Demasiadas solicitudes.");
  if (!_authLimiter) _authLimiter = createLimiter(15 * 60 * 1000, 15, "Demasiados intentos.");
  if (!_smsIpLimiter) _smsIpLimiter = createLimiter(24 * 60 * 60 * 1000, 5, "Demasiadas solicitudes.");
}

async function shutdownRateLimitStore() {
  // MemoryStore has nothing to clean up
}

export { apiLimiter, authLimiter, smsIpLimiter, buildAll, shutdownRateLimitStore };
