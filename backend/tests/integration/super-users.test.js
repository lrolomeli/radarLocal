import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import { authenticator } from "otplib";
import {
  api,
  bearer,
  createAddress,
  createBusiness,
  makeSuperAdmin,
  registerUser,
  resetData,
  setupTestApp,
} from "../helpers/api.js";

const TOTP_SECRET = "JBSWY3DPEHPK3PXP";

let app;
let pool;
let http;
let admin;
let target;

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  admin = await registerUser(app, { phone: "3355550001", first: "Super" });
  await makeSuperAdmin(pool, admin.uid);
  await pool.query(
    "UPDATE users SET totp_secret = $1, totp_enabled = true WHERE uid = $2",
    [TOTP_SECRET, admin.uid]
  );
  target = await registerUser(app, { phone: "3355550002", first: "Repa" });
});

const makeDriver = (body) =>
  http
    .post(`/api/_super/users/${target.uid}/make-driver`, {
      totp: authenticator.generate(TOTP_SECRET),
      ...body,
    })
    .set(bearer(admin.token));

describe("super admin: hacer repartidor", () => {
  it("asigna el rol sin zona base", async () => {
    const res = await makeDriver({ active: true });

    expect(res.status).toBe(200);
    expect(res.body.driver.active).toBe(true);
    expect(res.body.driver.base_latitude).toBeNull();
    expect(res.body.driver.base_longitude).toBeNull();
  });

  it("guarda la zona base cuando se envían coordenadas", async () => {
    const res = await makeDriver({
      active: true,
      base_latitude: 20.6597,
      base_longitude: -103.3496,
    });

    expect(res.status).toBe(200);
    expect(Number(res.body.driver.base_latitude)).toBeCloseTo(20.6597, 4);
    expect(Number(res.body.driver.base_longitude)).toBeCloseTo(-103.3496, 4);
  });

  it("permite al super admin cambiar el nivel de reputación", async () => {
    await makeDriver({ active: true });

    const res = await http
      .post(`/api/_super/users/${target.uid}/driver-level`, {
        level: 7,
        totp: authenticator.generate(TOTP_SECRET),
      })
      .set(bearer(admin.token));

    expect(res.status).toBe(200);
    expect(res.body.driver.reputation_level).toBe(7);
    expect(res.body.driver.reputation_points).toBe(7);
  });

  it("rechaza niveles inválidos y usuarios que no son repartidores", async () => {
    await makeDriver({ active: true });

    const tooHigh = await http
      .post(`/api/_super/users/${target.uid}/driver-level`, {
        level: 12,
        totp: authenticator.generate(TOTP_SECRET),
      })
      .set(bearer(admin.token));
    expect(tooHigh.status).toBe(400);
    expect(tooHigh.body.code).toBe("invalid_level");

    const notDriver = await registerUser(app, { phone: "3355550003", first: "Cliente" });
    const res = await http
      .post(`/api/_super/users/${notDriver.uid}/driver-level`, {
        level: 3,
        totp: authenticator.generate(TOTP_SECRET),
      })
      .set(bearer(admin.token));
    expect(res.status).toBe(404);
  });

  it("exige TOTP para cambiar el nivel", async () => {
    await makeDriver({ active: true });

    const res = await http
      .post(`/api/_super/users/${target.uid}/driver-level`, { level: 4, totp: "000000" })
      .set(bearer(admin.token));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("totp_invalid");
  });
});

describe("super admin: eliminar usuario", () => {
  const deleteUser = (uid, body = {}) =>
    http
      .post(`/api/_super/users/${uid}/delete`, {
        totp: authenticator.generate(TOTP_SECRET),
        ...body,
      })
      .set(bearer(admin.token));

  it("borra la cuenta y todas sus dependencias", async () => {
    await makeDriver({ active: true });
    const business = await createBusiness(pool);
    await createAddress(pool, target.uid);
    await pool.query(
      "INSERT INTO business_members (user_id, business_id, role) VALUES ($1, $2, 'admin')",
      [target.uid, business.id]
    );
    const coupon = await pool.query("SELECT id FROM coupons WHERE code = 'AYT-BIENVENIDA'");
    await pool.query(
      "INSERT INTO coupon_redemptions (coupon_id, user_id) VALUES ($1, $2)",
      [coupon.rows[0].id, target.uid]
    );

    const res = await deleteUser(target.uid);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ deleted: true, uid: target.uid });

    const counts = await Promise.all([
      pool.query("SELECT 1 FROM users WHERE uid = $1", [target.uid]),
      pool.query("SELECT 1 FROM drivers WHERE user_id = $1", [target.uid]),
      pool.query("SELECT 1 FROM addresses WHERE user_id = $1", [target.uid]),
      pool.query("SELECT 1 FROM business_members WHERE user_id = $1", [target.uid]),
      pool.query("SELECT 1 FROM coupon_redemptions WHERE user_id = $1", [target.uid]),
    ]);
    counts.forEach(({ rows }) => expect(rows).toHaveLength(0));
  });

  it("borra pedidos como cliente y como repartidor, con productos y fraude", async () => {
    const customerOrder = await pool.query(
      `INSERT INTO orders (order_number, user_id, status)
       VALUES ('DEL-CUSTOMER', $1, 'delivered') RETURNING id`,
      [target.uid]
    );
    const driverOrder = await pool.query(
      `INSERT INTO orders (order_number, user_id, driver_id, status)
       VALUES ('DEL-DRIVER', $1, $2, 'delivered') RETURNING id`,
      [admin.uid, target.uid]
    );
    const untouched = await pool.query(
      `INSERT INTO orders (order_number, user_id, status)
       VALUES ('DEL-OTHER', $1, 'delivered') RETURNING id`,
      [admin.uid]
    );
    await pool.query(
      `INSERT INTO order_products (order_id, name, quantity, price, subtotal)
       VALUES ($1, 'Producto', 1, 10, 10)`,
      [customerOrder.rows[0].id]
    );
    await pool.query(
      `INSERT INTO fraud_reports (order_id, driver_id, customer_id, reason)
       VALUES ($1, $2, $3, 'Prueba')`,
      [driverOrder.rows[0].id, target.uid, admin.uid]
    );

    const res = await deleteUser(target.uid);

    expect(res.status).toBe(200);
    const { rows: orders } = await pool.query(
      "SELECT id FROM orders WHERE user_id = $1 OR driver_id = $1",
      [target.uid]
    );
    expect(orders).toHaveLength(0);
    const { rows: products } = await pool.query(
      "SELECT 1 FROM order_products WHERE order_id = $1",
      [customerOrder.rows[0].id]
    );
    expect(products).toHaveLength(0);
    const { rows: reports } = await pool.query("SELECT 1 FROM fraud_reports");
    expect(reports).toHaveLength(0);
    const { rows: remaining } = await pool.query("SELECT 1 FROM orders WHERE id = $1", [
      untouched.rows[0].id,
    ]);
    expect(remaining).toHaveLength(1);
  });

  it("exige TOTP válido", async () => {
    const res = await deleteUser(target.uid, { totp: "000000" });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("totp_invalid");

    const missing = await http
      .post(`/api/_super/users/${target.uid}/delete`)
      .set(bearer(admin.token));
    expect(missing.status).toBe(403);
    expect(missing.body.code).toBe("totp_invalid");
  });

  it("protege a los super admins", async () => {
    const self = await deleteUser(admin.uid);
    expect(self.status).toBe(403);
    expect(self.body.code).toBe("cannot_delete_self");

    const other = await registerUser(app, { phone: "3355550009", first: "Otro" });
    await makeSuperAdmin(pool, other.uid);
    const res = await deleteUser(other.uid);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("cannot_delete_super_admin");
  });

  it("rechaza usuarios que no son super admin y usuarios inexistentes", async () => {
    const forbidden = await http
      .post(`/api/_super/users/${admin.uid}/delete`, {
        totp: authenticator.generate(TOTP_SECRET),
      })
      .set(bearer(target.token));
    expect(forbidden.status).toBe(403);

    const res = await deleteUser("uid-inexistente");
    expect(res.status).toBe(404);
  });
});
