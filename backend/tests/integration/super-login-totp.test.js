import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import { authenticator } from "otplib";
import { api, makeSuperAdmin, registerUser, resetData, setupTestApp } from "../helpers/api.js";

const TOTP_SECRET = "JBSWY3DPEHPK3PXP";

let app;
let pool;
let http;
let admin;

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  admin = await registerUser(app, { phone: "3399990001", first: "Super" });
  await makeSuperAdmin(pool, admin.uid);
});

const enableTotp = (uid) =>
  pool.query("UPDATE users SET totp_secret = $1, totp_enabled = true WHERE uid = $2", [
    TOTP_SECRET,
    uid,
  ]);

describe("login del super admin con TOTP", () => {
  it("pide el código después de validar la contraseña", async () => {
    await enableTotp(admin.uid);

    const res = await http.post("/api/auth/login", {
      identifier: admin.email,
      password: admin.password,
    });

    expect(res.status).toBe(200);
    expect(res.body.two_factor_required).toBe(true);
    expect(res.body.methods).toEqual(["totp"]);
    expect(res.body.ticket).toBeTruthy();
    expect(res.body.token).toBeUndefined();

    const verified = await http.post("/api/auth/login/verify", {
      ticket: res.body.ticket,
      method: "totp",
      code: authenticator.generate(TOTP_SECRET),
    });

    expect(verified.status).toBe(200);
    expect(verified.body.token).toBeTruthy();
    expect(verified.body.is_super_admin).toBe(true);
  });

  it("rechaza un código TOTP incorrecto", async () => {
    await enableTotp(admin.uid);
    const login = await http.post("/api/auth/login", {
      identifier: admin.email,
      password: admin.password,
    });

    const res = await http.post("/api/auth/login/verify", {
      ticket: login.body.ticket,
      method: "totp",
      code: "000000",
    });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("totp_invalid");
  });

  it("rechaza tickets inválidos", async () => {
    const res = await http.post("/api/auth/login/verify", {
      ticket: "no-es-un-ticket",
      method: "totp",
      code: "123456",
    });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("second_factor_ticket_invalid");
  });

  it("mantiene el login normal si el super admin no configuró TOTP", async () => {
    const res = await http.post("/api/auth/login", {
      identifier: admin.email,
      password: admin.password,
    });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.two_factor_required).toBeUndefined();
  });

  it("exige TOTP a cualquier usuario que lo tenga activo", async () => {
    const user = await registerUser(app, { phone: "3399990002", first: "Cliente" });
    await enableTotp(user.uid);

    const res = await http.post("/api/auth/login", {
      identifier: user.email,
      password: user.password,
    });

    expect(res.status).toBe(200);
    expect(res.body.two_factor_required).toBe(true);
    expect(res.body.methods).toEqual(["totp"]);
    expect(res.body.ticket).toBeTruthy();
  });
});
