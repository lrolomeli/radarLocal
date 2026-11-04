import { rateLimit, MemoryStore } from "express-rate-limit";

const loadTestKey = process.env.LOAD_TEST_KEY;
const skipIfLoadTest = (req) => {
  if (!loadTestKey) return false;
  return req.headers["x-load-test-key"] === loadTestKey;
};

const createLimiter = (windowMs, max, message) =>
  rateLimit({
    windowMs,
    max,
    skip: skipIfLoadTest,
    message: { error: message },
    standardHeaders: true,
    legacyHeaders: false,
    store: new MemoryStore(),
  });

// Created eagerly at module load (express-rate-limit forbids creating them per request)
const apiLimiter = createLimiter(
  15 * 60 * 1000,
  1000,
  "Demasiadas solicitudes. Intenta de nuevo en unos minutos."
);
const authLimiter = createLimiter(
  15 * 60 * 1000,
  15,
  "Demasiados intentos. Intenta de nuevo en 15 minutos."
);
const smsIpLimiter = createLimiter(
  24 * 60 * 60 * 1000,
  5,
  "Demasiadas solicitudes desde esta red. Intenta de nuevo en 24 horas."
);
const suggestionLimiter = createLimiter(
  60 * 60 * 1000,
  10,
  "Recibimos muchas sugerencias desde esta red. Intenta de nuevo más tarde."
);
const orderRequestLimiter = createLimiter(
  60 * 60 * 1000,
  10,
  "Recibimos muchas solicitudes desde esta red. Intenta de nuevo más tarde."
);
const chatLimiter = createLimiter(
  60 * 1000,
  30,
  "Enviaste muchos mensajes. Espera un momento e intenta de nuevo."
);

function buildAll() {
  // Limiters are module-level singletons; nothing to build.
}

async function shutdownRateLimitStore() {
  // MemoryStore has nothing to clean up
}

export {
  apiLimiter,
  authLimiter,
  smsIpLimiter,
  suggestionLimiter,
  orderRequestLimiter,
  chatLimiter,
  buildAll,
  shutdownRateLimitStore,
};
