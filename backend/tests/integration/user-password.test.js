import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import { api, bearer, registerUser, resetData, setupTestApp } from "../helpers/api.js";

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
  user = await registerUser(app, { phone: "3311110042", first: "Cliente" });
});

const changePassword = (payload) =>
  http.post("/api/profile/security/password", payload).set(bearer(user.token));

describe("cambio de contraseña", () => {
  it("exige sesión", async () => {
    const res = await http.post("/api/profile/security/password", {
      current_password: user.password,
      new_password: "nueva123",
    });
    expect(res.status).toBe(401);
  });

  it("rechaza la contraseña actual incorrecta", async () => {
    const res = await changePassword({
      current_password: "incorrecta",
      new_password: "nueva123",
    });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("invalid_current_password");

    const login = await http.post("/api/auth/login", {
      identifier: user.email,
      password: user.password,
    });
    expect(login.status).toBe(200);
  });

  it("exige una nueva contraseña de al menos 6 caracteres", async () => {
    const res = await changePassword({
      current_password: user.password,
      new_password: "12345",
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain("6 caracteres");
  });

  it("rechaza una nueva contraseña igual a la actual", async () => {
    const res = await changePassword({
      current_password: user.password,
      new_password: user.password,
    });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("password_unchanged");
  });

  it("cambia la contraseña y permite entrar con la nueva", async () => {
    const res = await changePassword({
      current_password: user.password,
      new_password: "nueva123",
    });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Contraseña actualizada");

    const oldLogin = await http.post("/api/auth/login", {
      identifier: user.email,
      password: user.password,
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await http.post("/api/auth/login", {
      identifier: user.email,
      password: "nueva123",
    });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.token).toBeTruthy();
  });
});
