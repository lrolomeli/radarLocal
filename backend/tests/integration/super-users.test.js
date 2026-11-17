import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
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
  target = await registerUser(app, { phone: "3355550002", first: "Repa" });
});

describe("super admin: eliminar usuario", () => {
  const deleteUser = (uid) =>
    http.post(`/api/_super/users/${uid}/delete`).set(bearer(admin.token));

  it("borra la cuenta y todas sus dependencias", async () => {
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
      pool.query("SELECT 1 FROM addresses WHERE user_id = $1", [target.uid]),
      pool.query("SELECT 1 FROM business_members WHERE user_id = $1", [target.uid]),
      pool.query("SELECT 1 FROM coupon_redemptions WHERE user_id = $1", [target.uid]),
    ]);
    counts.forEach(({ rows }) => expect(rows).toHaveLength(0));
  });

  it("borra los pedidos del usuario con sus productos", async () => {
    const customerOrder = await pool.query(
      `INSERT INTO orders (order_number, user_id, status)
       VALUES ('DEL-CUSTOMER', $1, 'delivered') RETURNING id`,
      [target.uid]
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

    const res = await deleteUser(target.uid);

    expect(res.status).toBe(200);
    const { rows: orders } = await pool.query(
      "SELECT id FROM orders WHERE user_id = $1",
      [target.uid]
    );
    expect(orders).toHaveLength(0);
    const { rows: products } = await pool.query(
      "SELECT 1 FROM order_products WHERE order_id = $1",
      [customerOrder.rows[0].id]
    );
    expect(products).toHaveLength(0);
    const { rows: remaining } = await pool.query("SELECT 1 FROM orders WHERE id = $1", [
      untouched.rows[0].id,
    ]);
    expect(remaining).toHaveLength(1);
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
      .post(`/api/_super/users/${admin.uid}/delete`)
      .set(bearer(target.token));
    expect(forbidden.status).toBe(403);

    const res = await deleteUser("uid-inexistente");
    expect(res.status).toBe(404);
  });
});

describe("super admin: suspender usuario", () => {
  const suspend = (uid, body = {}) =>
    http.post(`/api/_super/users/${uid}/suspension`, body).set(bearer(admin.token));

  it("suspende temporalmente con motivo y fecha futura", async () => {
    const until = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const res = await suspend(target.uid, {
      suspended: true,
      reason: "Incumplimiento de normas",
      permanent: false,
      until,
    });

    expect(res.status).toBe(200);
    expect(res.body.suspended).toBe(true);
    expect(res.body.suspended_permanent).toBe(false);
    expect(new Date(res.body.suspended_until).toISOString()).toBe(until);
    expect(res.body.suspension_reason).toBe("Incumplimiento de normas");
  });

  it("suspende permanentemente y luego desbloquea", async () => {
    const permanent = await suspend(target.uid, {
      suspended: true,
      reason: "Fraude reiterado",
      permanent: true,
    });

    expect(permanent.status).toBe(200);
    expect(permanent.body.suspended).toBe(true);
    expect(permanent.body.suspended_permanent).toBe(true);
    expect(permanent.body.suspended_until).toBeNull();

    const unlocked = await suspend(target.uid, { suspended: false });
    expect(unlocked.status).toBe(200);
    expect(unlocked.body.suspended).toBe(false);
    expect(unlocked.body.suspended_permanent).toBe(false);
    expect(unlocked.body.suspended_until).toBeNull();
    expect(unlocked.body.suspension_reason).toBeNull();
  });

  it("no altera los puntos negativos de reputación", async () => {
    await pool.query("UPDATE users SET reputation_negative_points = 2 WHERE uid = $1", [
      target.uid,
    ]);

    const res = await suspend(target.uid, {
      suspended: true,
      reason: "Bloqueo manual",
      permanent: true,
    });

    expect(res.status).toBe(200);
    const { rows } = await pool.query(
      "SELECT reputation_negative_points FROM users WHERE uid = $1",
      [target.uid]
    );
    expect(rows[0].reputation_negative_points).toBe(2);
  });

  it("valida motivo y fecha", async () => {
    const noReason = await suspend(target.uid, {
      suspended: true,
      permanent: true,
    });
    expect(noReason.status).toBe(400);
    expect(noReason.body.code).toBe("reason_required");

    const noUntil = await suspend(target.uid, {
      suspended: true,
      reason: "Motivo válido",
      permanent: false,
    });
    expect(noUntil.status).toBe(400);
    expect(noUntil.body.code).toBe("invalid_until");

    const past = await suspend(target.uid, {
      suspended: true,
      reason: "Motivo válido",
      permanent: false,
      until: new Date(Date.now() - 60_000).toISOString(),
    });
    expect(past.status).toBe(400);
    expect(past.body.code).toBe("invalid_until");
  });

  it("protege a los super admins", async () => {
    const self = await suspend(admin.uid, {
      suspended: true,
      reason: "Motivo válido",
      permanent: true,
    });
    expect(self.status).toBe(403);
    expect(self.body.code).toBe("cannot_suspend_self");

    const other = await registerUser(app, { phone: "3355550010", first: "Otro" });
    await makeSuperAdmin(pool, other.uid);
    const res = await suspend(other.uid, {
      suspended: true,
      reason: "Motivo válido",
      permanent: true,
    });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("cannot_suspend_super_admin");
  });
});
