import request from "supertest";
import runSetup from "../../db/setup.js";
import { createExpressApp } from "../../src/boot/worker.js";
import { createTestPool, ensureTestDatabase, resetData } from "./db.js";

export { resetData, all } from "./db.js";

const loadTestKey = () => process.env.LOAD_TEST_KEY;
const superKey = () => process.env.SUPER_ADMIN_SECURITY_KEY;

export async function setupTestApp() {
  await ensureTestDatabase();
  const pool = createTestPool();
  await runSetup(pool);
  await resetData(pool);
  const app = createExpressApp(pool);
  return { app, pool };
}

const client = (app) => request(app);

export const api = (app) => {
  const agent = client(app);
  const headers = () => ({ "x-load-test-key": loadTestKey() });

  const send = (method) => (path, body) => {
    const req = agent[method](path).set(headers());
    if (!["get", "head"].includes(method) && path.startsWith("/api/_super")) {
      req.set("x-super-key", superKey() || "");
    }
    return method === "get" || method === "delete" ? req : req.send(body ?? {});
  };

  return {
    get: send("get"),
    post: send("post"),
    put: send("put"),
    delete: send("delete"),
  };
};

export const bearer = (token) => ({ Authorization: `Bearer ${token}` });

export async function registerUser(app, { phone, first = "Test", last = "User" } = {}) {
  const http = api(app);
  await http.post("/api/phone/send-code", { phone });
  const verified = await http.post("/api/phone/verify-code", { phone, code: "12345" });
  const phoneToken = verified.body.token;

  const email = `${first.toLowerCase()}${phone}@test.mx`;
  const registered = await http.post("/api/auth/register", {
    phone,
    phone_token: phoneToken,
    first_name: first,
    last_name: last,
    email,
    password: "secret123",
    terms_accepted: true,
  });

  return { ...registered.body, email, password: "secret123" };
}

export async function makeSuperAdmin(pool, uid) {
  await pool.query("UPDATE users SET is_super_admin = true WHERE uid = $1", [uid]);
}

export async function createBusiness(
  pool,
  { name = "Tienda Test", maxKm = 5, reputationExempt = false, ordersPaused = false } = {}
) {
  const slug = `test-${Math.random().toString(36).slice(2, 10)}`;
  const { rows } = await pool.query(
    `INSERT INTO businesses (slug, name, hours, timezone, delivery_max_distance_km, address, active, reputation_exempt, orders_paused)
     VALUES ($1, $2, $3, 'America/Mexico_City', $4, $5, true, $6, $7)
     RETURNING *`,
    [
      slug,
      name,
      JSON.stringify({ enabled: false, schedules: [], dayScheduleIds: {} }),
      maxKm,
      JSON.stringify({ street: "Av. Hidalgo", ext_num: "100", city: "Guadalajara", latitude: 20.6597, longitude: -103.3496 }),
      reputationExempt,
      ordersPaused,
    ]
  );
  return rows[0];
}

export async function createProduct(
  pool,
  businessId,
  { name = "Manzana", price = 5, unit = "pieces", stock = null, featured = false } = {}
) {
  const { rows } = await pool.query(
    `INSERT INTO products (business_id, name, price, unit_key, available, stock, is_featured)
     VALUES ($1, $2, $3, $4, true, $5, $6) RETURNING *`,
    [businessId, name, price, unit, stock, featured]
  );
  return rows[0];
}

export async function createAddress(pool, userId, { lat = 20.6650, lng = -103.3550 } = {}) {
  const { rows } = await pool.query(
    `INSERT INTO addresses (user_id, label, street, ext_num, city, zip, latitude, longitude, is_active)
     VALUES ($1, 'Casa', 'Calle Falsa', '742', 'Guadalajara', '44100', $2, $3, true) RETURNING *`,
    [userId, lat, lng]
  );
  return rows[0];
}

export async function createDriver(pool, userId, { active = true, lat = 20.6645, lng = -103.3545 } = {}) {
  const { rows } = await pool.query(
    `INSERT INTO drivers (user_id, active, is_available, base_latitude, base_longitude)
     VALUES ($1, $2, true, $3, $4) RETURNING *`,
    [userId, active, lat, lng]
  );
  return rows[0];
}
