import request from "supertest";
import runSetup from "../../db/setup.js";
import { createExpressApp } from "../../src/boot/worker.js";
import { createTestPool, ensureTestDatabase, resetData } from "./db.js";
import { pointsForLevel } from "../../helpers/driverReputation.js";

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
    terms_version: "1.0",
  });

  return { ...registered.body, email, password: "secret123" };
}

export async function makeSuperAdmin(pool, uid) {
  await pool.query("UPDATE users SET is_super_admin = true WHERE uid = $1", [uid]);
}

export async function createBusiness(
  pool,
  {
    name = "Tienda Test",
    description = null,
    category = null,
    reputationExempt = false,
    ordersPaused = false,
    catalogImagesEnabled = true,
    homeHidden = false,
    homePosition = 0,
    deliveryEnabled = true,
    pickupEnabled = true,
  } = {}
) {
  const slug = `test-${Math.random().toString(36).slice(2, 10)}`;
  const { rows } = await pool.query(
    `INSERT INTO businesses
       (slug, name, description, category, hours, timezone, address, active, reputation_exempt, orders_paused,
        catalog_images_enabled, home_hidden, home_position, delivery_enabled, pickup_enabled)
     VALUES ($1, $2, $3, $4, $5, 'America/Mexico_City', $6, true, $7, $8, $9, $10, $11, $12, $13)
     RETURNING *`,
    [
      slug,
      name,
      description,
      category,
      JSON.stringify({ enabled: false, schedules: [], dayScheduleIds: {} }),
      JSON.stringify({ street: "Av. Hidalgo", ext_num: "100", city: "Guadalajara", latitude: 20.6597, longitude: -103.3496 }),
      reputationExempt,
      ordersPaused,
      catalogImagesEnabled,
      homeHidden,
      homePosition,
      deliveryEnabled,
      pickupEnabled,
    ]
  );
  return rows[0];
}

export async function createProduct(
  pool,
  businessId,
  { name = "Manzana", price = 5, unit = "pieces", stock = null, featured = false, image = null } = {}
) {
  const { rows } = await pool.query(
    `INSERT INTO products (business_id, name, price, unit_key, available, stock, is_featured, image)
     VALUES ($1, $2, $3, $4, true, $5, $6, $7) RETURNING *`,
    [businessId, name, price, unit, stock, featured, image]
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

export async function setDriverLevel(pool, userId, level) {
  await pool.query(
    "UPDATE drivers SET level = $1, level_points = $2 WHERE user_id = $3",
    [level, pointsForLevel(level), userId]
  );
}

export async function createDriver(
  pool,
  userId,
  {
    active = true,
    lat = 20.6645,
    lng = -103.3545,
    radius = 5,
    blockMeters = 250,
    blockPrice = 5,
    riskPct = 5,
  } = {}
) {
  const { rows } = await pool.query(
    `INSERT INTO drivers
       (user_id, active, is_available, base_latitude, base_longitude, service_radius_km,
        delivery_block_meters, delivery_block_price, risk_fee_pct)
     VALUES ($1, $2, true, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [userId, active, lat, lng, radius, blockMeters, blockPrice, riskPct]
  );
  return rows[0];
}
