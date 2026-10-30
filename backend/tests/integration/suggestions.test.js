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
let customer;
let superAdmin;

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  customer = await registerUser(app, { phone: "3355550001", first: "Cliente" });
  superAdmin = await registerUser(app, { phone: "3355550002", first: "Super" });
  await makeSuperAdmin(pool, superAdmin.uid);
});

describe("buzón de sugerencias", () => {
  it("guarda una sugerencia anónima con nombre y contacto opcionales", async () => {
    const res = await http.post("/api/suggestions", {
      name: "Ana",
      contact: "ana@example.com",
      message: "  Me gustaría poder pedir a más negocios.  ",
    });

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(res.body.id).toBeTruthy();

    const { rows } = await pool.query("SELECT * FROM suggestions");
    expect(rows).toHaveLength(1);
    expect(rows[0].user_id).toBeNull();
    expect(rows[0].name).toBe("Ana");
    expect(rows[0].contact).toBe("ana@example.com");
    expect(rows[0].message).toBe("Me gustaría poder pedir a más negocios.");
  });

  it("vincula la sugerencia a la cuenta cuando hay sesión", async () => {
    const res = await http
      .post("/api/suggestions", { message: "Una idea desde mi cuenta." })
      .set(bearer(customer.token));

    expect(res.status).toBe(201);

    const { rows } = await pool.query("SELECT * FROM suggestions");
    expect(rows).toHaveLength(1);
    expect(rows[0].user_id).toBe(customer.uid);
    expect(rows[0].name).toBeNull();
    expect(rows[0].contact).toBeNull();
  });

  it("ignora un token inválido y guarda como anónima", async () => {
    const res = await http
      .post("/api/suggestions", { message: "Sin sesión válida." })
      .set(bearer("token-invalido"));

    expect(res.status).toBe(201);

    const { rows } = await pool.query("SELECT user_id FROM suggestions");
    expect(rows[0].user_id).toBeNull();
  });

  it("rechaza mensajes vacíos o demasiado largos", async () => {
    const empty = await http.post("/api/suggestions", { message: "   " });
    expect(empty.status).toBe(400);
    expect(empty.body.code).toBe("suggestion_message_required");

    const tooLong = await http.post("/api/suggestions", { message: "a".repeat(2001) });
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.code).toBe("suggestion_message_too_long");
  });

  it("solo el super admin puede consultar la bandeja", async () => {
    await http.post("/api/suggestions", { name: "Ana", message: "Primera idea." });
    await http
      .post("/api/suggestions", { message: "Segunda idea." })
      .set(bearer(customer.token));

    const forbidden = await http.get("/api/_super/suggestions").set(bearer(customer.token));
    expect(forbidden.status).toBe(403);

    const list = await http.get("/api/_super/suggestions").set(bearer(superAdmin.token));
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(2);
    expect(list.body[0].message).toBe("Segunda idea.");
    expect(list.body[0].name).toBe("Cliente User");
    expect(list.body[1].name).toBe("Ana");

    const filtered = await http
      .get("/api/_super/suggestions?q=Primera")
      .set(bearer(superAdmin.token));
    expect(filtered.body).toHaveLength(1);
    expect(filtered.body[0].message).toBe("Primera idea.");
  });
});
