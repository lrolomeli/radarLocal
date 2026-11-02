import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import { api, bearer, registerUser, setupTestApp } from "../helpers/api.js";

let app;
let pool;

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
});

afterAll(async () => {
  await pool.end();
});

describe("auth", () => {
  const phone = "3311110001";

  it("rechaza teléfonos inválidos en send-code", async () => {
    const res = await api(app).post("/api/phone/send-code", { phone: "123" });
    expect(res.status).toBe(400);
  });

  it("verifica el teléfono con el código de desarrollo", async () => {
    const http = api(app);
    const sent = await http.post("/api/phone/send-code", { phone });
    expect(sent.status).toBe(200);

    const wrong = await http.post("/api/phone/verify-code", { phone, code: "99999" });
    expect(wrong.status).toBe(400);

    const ok = await http.post("/api/phone/verify-code", { phone, code: "12345" });
    expect(ok.status).toBe(200);
    expect(typeof ok.body.token).toBe("string");
  });

  it("registra al cliente y devuelve token + rol cliente", async () => {
    const user = await registerUser(app, { phone, first: "Ana", last: "Pérez" });
    expect(user.token).toBeTruthy();
    expect(user.uid).toBeTruthy();
    expect(user.email).toBe(`ana${phone}@test.mx`);
    expect(user.is_super_admin).toBe(false);
  });

  it("no permite registrar el mismo email dos veces", async () => {
    const http = api(app);
    const other = "3311110002";
    await http.post("/api/phone/send-code", { phone: other });
    const verified = await http.post("/api/phone/verify-code", { phone: other, code: "12345" });

    const res = await http.post("/api/auth/register", {
      phone: other,
      phone_token: verified.body.token,
      first_name: "Otro",
      last_name: "User",
      email: `ana${phone}@test.mx`,
      password: "secret123",
      terms_accepted: true,
      terms_version: "1.0",
    });
    expect(res.status).toBe(409);
  });

  it("exige aceptar los Términos y Condiciones", async () => {
    const http = api(app);
    const other = "3311110004";
    await http.post("/api/phone/send-code", { phone: other });
    const verified = await http.post("/api/phone/verify-code", { phone: other, code: "12345" });

    const res = await http.post("/api/auth/register", {
      phone: other,
      phone_token: verified.body.token,
      first_name: "Sin",
      last_name: "Términos",
      email: `sinterminos${other}@test.mx`,
      password: "secret123",
    });
    expect(res.status).toBe(400);
  });

  it("exige un token de teléfono válido", async () => {
    const res = await api(app).post("/api/auth/register", {
      phone: "3311110003",
      phone_token: "token-inventado",
      first_name: "Sin",
      last_name: "Token",
      email: "sintoken3311110003@test.mx",
      password: "secret123",
      terms_accepted: true,
      terms_version: "1.0",
    });
    expect(res.status).toBe(400);
  });

  it("inicia sesión con teléfono y con email", async () => {
    const http = api(app);
    const byPhone = await http.post("/api/auth/login", { identifier: phone, password: "secret123" });
    expect(byPhone.status).toBe(200);
    expect(byPhone.body.token).toBeTruthy();

    const byEmail = await http.post("/api/auth/login", {
      identifier: `ana${phone}@test.mx`,
      password: "secret123",
    });
    expect(byEmail.status).toBe(200);
    expect(byEmail.body.uid).toBe(byPhone.body.uid);
  });

  it("rechaza contraseña incorrecta", async () => {
    const res = await api(app).post("/api/auth/login", { identifier: phone, password: "mala" });
    expect(res.status).toBe(401);
  });

  it("GET /me exige token", async () => {
    expect((await api(app).get("/api/me")).status).toBe(401);
    expect((await api(app).get("/api/me").set(bearer("token-malo"))).status).toBe(401);
  });

  it("GET /me devuelve el perfil con roles", async () => {
    const http = api(app);
    const login = await http.post("/api/auth/login", { identifier: phone, password: "secret123" });
    const res = await http.get("/api/me").set(bearer(login.body.token));

    expect(res.status).toBe(200);
    expect(res.body.phone).toBe(phone);
    expect(res.body.first_name).toBe("Ana");
    expect(res.body.roles).toEqual({ businesses: [], driver: { active: false, is_available: false } });
  });
});
