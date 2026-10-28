import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
import {
  bearer,
  makeSuperAdmin,
  registerUser,
  resetData,
  setupTestApp,
} from "../helpers/api.js";

let app;
let pool;
let admin;
let regular;

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  admin = await registerUser(app, { phone: "3388880001", first: "Super" });
  await makeSuperAdmin(pool, admin.uid);
  regular = await registerUser(app, { phone: "3388880002", first: "Cliente" });
});

const mutateSettings = (key) => {
  const req = request(app)
    .put("/api/_super/settings")
    .set(bearer(admin.token))
    .send({ commission_rate: 5 });
  return key === undefined ? req : req.set("x-super-key", key);
};

describe("clave de seguridad del super admin", () => {
  it("exige la clave en las mutaciones", async () => {
    const missing = await mutateSettings();
    expect(missing.status).toBe(403);
    expect(missing.body.code).toBe("super_key_required");

    const wrong = await mutateSettings("clave-incorrecta");
    expect(wrong.status).toBe(403);
    expect(wrong.body.code).toBe("super_key_invalid");

    const ok = await mutateSettings(process.env.SUPER_ADMIN_SECURITY_KEY);
    expect(ok.status).toBe(200);
  });

  it("permite lecturas sin clave", async () => {
    const res = await request(app)
      .get("/api/_super/settings")
      .set(bearer(admin.token));
    expect(res.status).toBe(200);
  });

  it("valida la clave desde la puerta del panel", async () => {
    const ok = await request(app)
      .post("/api/_super/security/verify")
      .set(bearer(admin.token))
      .set("x-super-key", process.env.SUPER_ADMIN_SECURITY_KEY);
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ ok: true });

    const wrong = await request(app)
      .post("/api/_super/security/verify")
      .set(bearer(admin.token))
      .set("x-super-key", "otra-clave");
    expect(wrong.status).toBe(403);
    expect(wrong.body.code).toBe("super_key_invalid");
  });

  it("no acepta la clave para usuarios que no son super admin", async () => {
    const res = await request(app)
      .put("/api/_super/settings")
      .set(bearer(regular.token))
      .set("x-super-key", process.env.SUPER_ADMIN_SECURITY_KEY)
      .send({ commission_rate: 5 });
    expect(res.status).toBe(403);
    expect(res.body.error).toContain("super admin");
  });
});
