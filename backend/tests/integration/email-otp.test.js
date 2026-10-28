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
  user = await registerUser(app, { phone: "3322220001", first: "Cliente" });
});

const verifyEmail = (uid = user.uid) =>
  pool.query("UPDATE users SET email_verified = true WHERE uid = $1", [uid]);

const enableEmailOtp = async (token = user.token) => {
  const res = await http
    .post("/api/profile/security/email/enable")
    .set(bearer(token));
  expect(res.status).toBe(200);
  return res;
};

const login = (identity = user) =>
  http.post("/api/auth/login", {
    identifier: identity.email,
    password: identity.password,
  });

const requestLoginCode = async (ticket) => {
  const res = await http.post("/api/auth/login/email-code", { ticket });
  expect(res.status).toBe(200);
  return res.body.dev_code;
};

describe("código por email como segundo factor", () => {
  it("no se puede activar si el correo no está verificado", async () => {
    const res = await http
      .post("/api/profile/security/email/enable")
      .set(bearer(user.token));

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("email_not_verified");
  });

  it("activa el factor y lo ofrece en el login", async () => {
    await verifyEmail();
    await enableEmailOtp();

    const status = await http
      .get("/api/profile/security/status")
      .set(bearer(user.token));
    expect(status.body.email.enabled).toBe(true);
    expect(status.body.email.verified).toBe(true);

    const loginRes = await login();
    expect(loginRes.body.two_factor_required).toBe(true);
    expect(loginRes.body.methods).toEqual(["email"]);
    expect(loginRes.body.email_hint).toContain("***");
  });

  it("permite elegir entre TOTP y email cuando ambos están activos", async () => {
    await verifyEmail();
    await enableEmailOtp();
    await pool.query(
      "UPDATE users SET totp_secret = $1, totp_enabled = true WHERE uid = $2",
      [TOTP_SECRET, user.uid]
    );

    const res = await login();
    expect(res.body.two_factor_required).toBe(true);
    expect(res.body.methods.sort()).toEqual(["email", "totp"]);

    const verified = await http.post("/api/auth/login/verify", {
      ticket: res.body.ticket,
      method: "totp",
      code: authenticator.generate(TOTP_SECRET),
    });
    expect(verified.status).toBe(200);
    expect(verified.body.token).toBeTruthy();
  });

  it("inicia sesión con el código enviado por email", async () => {
    await verifyEmail();
    await enableEmailOtp();

    const loginRes = await login();
    const code = await requestLoginCode(loginRes.body.ticket);
    expect(code).toMatch(/^\d{6}$/);

    const verified = await http.post("/api/auth/login/verify", {
      ticket: loginRes.body.ticket,
      method: "email",
      code,
    });

    expect(verified.status).toBe(200);
    expect(verified.body.token).toBeTruthy();
    expect(verified.body.email_otp_enabled).toBe(true);
  });

  it("rechaza códigos incorrectos, expirados y reutilizados", async () => {
    await verifyEmail();
    await enableEmailOtp();

    const loginRes = await login();
    const code = await requestLoginCode(loginRes.body.ticket);
    const wrong = await http.post("/api/auth/login/verify", {
      ticket: loginRes.body.ticket,
      method: "email",
      code: "000000",
    });
    expect(wrong.status).toBe(403);
    expect(wrong.body.code).toBe("email_otp_invalid");

    await pool.query(
      "UPDATE email_otp_codes SET expires_at = now() - interval '1 minute' WHERE uid = $1",
      [user.uid]
    );
    const expired = await http.post("/api/auth/login/verify", {
      ticket: loginRes.body.ticket,
      method: "email",
      code,
    });
    expect(expired.status).toBe(403);
    expect(expired.body.code).toBe("email_otp_invalid");

    const fresh = await requestLoginCode(loginRes.body.ticket);
    const ok = await http.post("/api/auth/login/verify", {
      ticket: loginRes.body.ticket,
      method: "email",
      code: fresh,
    });
    expect(ok.status).toBe(200);

    const reused = await http.post("/api/auth/login/verify", {
      ticket: loginRes.body.ticket,
      method: "email",
      code: fresh,
    });
    expect(reused.status).toBe(403);
    expect(reused.body.code).toBe("email_otp_invalid");
  });

  it("bloquea al superar los intentos", async () => {
    await verifyEmail();
    await enableEmailOtp();

    const loginRes = await login();
    await requestLoginCode(loginRes.body.ticket);

    for (let i = 0; i < 4; i += 1) {
      const res = await http.post("/api/auth/login/verify", {
        ticket: loginRes.body.ticket,
        method: "email",
        code: "000000",
      });
      expect(res.status).toBe(403);
    }

    const blocked = await http.post("/api/auth/login/verify", {
      ticket: loginRes.body.ticket,
      method: "email",
      code: "000000",
    });
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe("email_otp_too_many_attempts");
  });

  it("desactiva el factor con un código enviado al correo", async () => {
    await verifyEmail();
    await enableEmailOtp();

    const send = await http
      .post("/api/profile/security/email/disable/code")
      .set(bearer(user.token));
    expect(send.status).toBe(200);
    expect(send.body.dev_code).toMatch(/^\d{6}$/);

    const disabled = await http
      .post("/api/profile/security/email/disable", { code: send.body.dev_code })
      .set(bearer(user.token));
    expect(disabled.status).toBe(200);
    expect(disabled.body).toEqual({ enabled: false });

    const loginRes = await login();
    expect(loginRes.body.two_factor_required).toBeUndefined();
    expect(loginRes.body.token).toBeTruthy();
  });

  it("no acepta un código de desactivación para iniciar sesión", async () => {
    await verifyEmail();
    await enableEmailOtp();

    const send = await http
      .post("/api/profile/security/email/disable/code")
      .set(bearer(user.token));
    const loginRes = await login();

    const res = await http.post("/api/auth/login/verify", {
      ticket: loginRes.body.ticket,
      method: "email",
      code: send.body.dev_code,
    });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("email_otp_invalid");
  });

  it("el super admin puede restablecer ambos factores", async () => {
    await verifyEmail();
    await enableEmailOtp();
    await pool.query(
      "UPDATE users SET totp_secret = $1, totp_enabled = true WHERE uid = $2",
      [TOTP_SECRET, user.uid]
    );

    const admin = await registerUser(app, { phone: "3322220002", first: "Super" });
    await makeSuperAdmin(pool, admin.uid);

    const res = await http
      .post(`/api/_super/users/${user.uid}/reset-second-factor`)
      .set(bearer(admin.token));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ reset: true, uid: user.uid });

    const { rows } = await pool.query(
      "SELECT totp_secret, totp_enabled, email_otp_enabled FROM users WHERE uid = $1",
      [user.uid]
    );
    expect(rows[0].totp_secret).toBeNull();
    expect(rows[0].totp_enabled).toBe(false);
    expect(rows[0].email_otp_enabled).toBe(false);

    const loginRes = await login();
    expect(loginRes.body.two_factor_required).toBeUndefined();
  });
});
