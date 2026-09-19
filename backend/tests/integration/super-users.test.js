import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import { authenticator } from "otplib";
import {
  api,
  bearer,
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
