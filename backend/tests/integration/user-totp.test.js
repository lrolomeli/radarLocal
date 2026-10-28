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

let app;
let pool;
let http;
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
  user = await registerUser(app, { phone: "3311110001", first: "Cliente" });
});

const enableTotp = async () => {
  const setup = await http
    .post("/api/profile/security/totp/setup")
    .set(bearer(user.token));
  const code = authenticator.generate(setup.body.secret);
  await http
    .post("/api/profile/security/totp/verify", { totp: code })
    .set(bearer(user.token));
  return setup.body.secret;
};

describe("TOTP de usuario", () => {
  it("inicia desactivado", async () => {
    const res = await http
      .get("/api/profile/security/totp/status")
      .set(bearer(user.token));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ enabled: false, pending: false });
  });

  it("activa TOTP sin pedir contraseña y confirma el código", async () => {
    const setup = await http
      .post("/api/profile/security/totp/setup")
      .set(bearer(user.token));

    expect(setup.status).toBe(200);
    expect(setup.body.qr).toContain("data:image");
    expect(setup.body.secret).toBeTruthy();

    const pending = await http
      .get("/api/profile/security/totp/status")
      .set(bearer(user.token));
    expect(pending.body).toEqual({ enabled: false, pending: true });

    const code = authenticator.generate(setup.body.secret);
    const verified = await http
      .post("/api/profile/security/totp/verify", { totp: code })
      .set(bearer(user.token));
    expect(verified.status).toBe(200);
    expect(verified.body).toEqual({ enabled: true });

    const status = await http
      .get("/api/profile/security/totp/status")
      .set(bearer(user.token));
    expect(status.body.enabled).toBe(true);
  });

  it("exige el código al iniciar sesión", async () => {
    const secret = await enableTotp();

    const login = await http.post("/api/auth/login", {
      identifier: user.email,
      password: user.password,
    });
    expect(login.body.two_factor_required).toBe(true);
    expect(login.body.methods).toEqual(["totp"]);
    expect(login.body.token).toBeUndefined();

    const verified = await http.post("/api/auth/login/verify", {
      ticket: login.body.ticket,
      method: "totp",
      code: authenticator.generate(secret),
    });
    expect(verified.status).toBe(200);
    expect(verified.body.token).toBeTruthy();
    expect(verified.body.totp_enabled).toBe(true);
  });

  it("desactiva con el código actual y sin contraseña", async () => {
    const secret = await enableTotp();
    const code = authenticator.generate(secret);

    const res = await http
      .post("/api/profile/security/totp/disable", { totp: code })
      .set(bearer(user.token));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ enabled: false });

    const login = await http.post("/api/auth/login", {
      identifier: user.email,
      password: user.password,
    });
    expect(login.body.token).toBeTruthy();
    expect(login.body.two_factor_required).toBeUndefined();
  });

  it("rechaza un código incorrecto al desactivar", async () => {
    await enableTotp();

    const res = await http
      .post("/api/profile/security/totp/disable", { totp: "000000" })
      .set(bearer(user.token));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("totp_invalid");
  });
});

describe("reset de TOTP por super admin", () => {
  it("limpia el TOTP de un usuario normal", async () => {
    const admin = await registerUser(app, { phone: "3311110002", first: "Super" });
    await makeSuperAdmin(pool, admin.uid);
    await enableTotp();

    const res = await http
      .post(`/api/_super/users/${user.uid}/reset-second-factor`)
      .set(bearer(admin.token));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ reset: true, uid: user.uid });

    const { rows } = await pool.query(
      "SELECT totp_secret, totp_enabled FROM users WHERE uid = $1",
      [user.uid]
    );
    expect(rows[0].totp_secret).toBeNull();
    expect(rows[0].totp_enabled).toBe(false);

    const login = await http.post("/api/auth/login", {
      identifier: user.email,
      password: user.password,
    });
    expect(login.body.token).toBeTruthy();
    expect(login.body.two_factor_required).toBeUndefined();
  });

  it("no permite resetear a un super admin ni a uno mismo", async () => {
    const admin = await registerUser(app, { phone: "3311110003", first: "Super" });
    await makeSuperAdmin(pool, admin.uid);

    const self = await http
      .post(`/api/_super/users/${admin.uid}/reset-second-factor`)
      .set(bearer(admin.token));
    expect(self.status).toBe(403);
    expect(self.body.code).toBe("cannot_reset_self");

    const other = await registerUser(app, { phone: "3311110004", first: "Otro" });
    await makeSuperAdmin(pool, other.uid);
    const res = await http
      .post(`/api/_super/users/${other.uid}/reset-second-factor`)
      .set(bearer(admin.token));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("cannot_reset_super_admin_totp");
  });

  it("rechaza a usuarios que no son super admin", async () => {
    await enableTotp();

    const res = await http
      .post(`/api/_super/users/${user.uid}/reset-second-factor`)
      .set(bearer(user.token));
    expect(res.status).toBe(403);
  });
});
