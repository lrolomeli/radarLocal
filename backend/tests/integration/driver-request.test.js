import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  api,
  bearer,
  makeSuperAdmin,
  registerUser,
  resetData,
  setupTestApp,
} from "../helpers/api.js";

let app;
let pool;
let http;
let admin;
let user;

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  admin = await registerUser(app, { phone: "3366660001", first: "Super" });
  await makeSuperAdmin(pool, admin.uid);
  user = await registerUser(app, { phone: "3366660002", first: "Cli" });
});

const requestDriver = () =>
  http
    .post("/api/profile/become-driver")
    .set(bearer(user.token))
    .send({ terms_accepted: true, terms_version: "1.0" });

describe("solicitud para ser repartidor", () => {
  it("registra la solicitud, notifica al super admin y es idempotente", async () => {
    const res = await requestDriver();

    expect(res.status).toBe(200);
    expect(res.body.message).toContain("deseas ser repartidor");

    const { rows } = await pool.query("SELECT driver_requested FROM users WHERE uid = $1", [user.uid]);
    expect(rows[0].driver_requested).toBe(true);

    const notifications = await pool.query(
      "SELECT id FROM notifications WHERE event = 'driver_request'"
    );
    expect(notifications.rowCount).toBeGreaterThan(0);
    const firstCount = notifications.rowCount;

    await requestDriver();

    const after = await pool.query("SELECT id FROM notifications WHERE event = 'driver_request'");
    expect(after.rowCount).toBe(firstCount);
  });

  it("el super admin puede descartar la solicitud", async () => {
    await requestDriver();

    const res = await http
      .post(`/api/_super/users/${user.uid}/driver-request`, { action: "dismiss" })
      .set(bearer(admin.token));

    expect(res.status).toBe(200);
    expect(res.body.driver_requested).toBe(false);
  });

  it("hacer repartidor limpia la solicitud", async () => {
    await requestDriver();

    const res = await http
      .post(`/api/_super/users/${user.uid}/make-driver`, {
        active: true,
      })
      .set(bearer(admin.token));

    expect(res.status).toBe(200);
    expect(res.body.driver.active).toBe(true);
    expect(res.body.driver_requested).toBe(false);
  });
});
