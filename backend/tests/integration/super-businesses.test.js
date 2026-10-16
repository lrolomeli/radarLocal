import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  api,
  bearer,
  createBusiness,
  makeSuperAdmin,
  registerUser,
  resetData,
  setupTestApp,
} from "../helpers/api.js";

let app;
let pool;
let http;
let superAdmin;
let business;

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  superAdmin = await registerUser(app, { phone: "3355550001", first: "Super" });
  await makeSuperAdmin(pool, superAdmin.uid);
  business = await createBusiness(pool, { name: "Negocio" });
});

describe("super: exención del límite de reputación", () => {
  it("autoriza y revoca la exención de un negocio", async () => {
    const granted = await http
      .put(`/api/_super/businesses/${business.id}`, { reputation_exempt: true })
      .set(bearer(superAdmin.token));

    expect(granted.status).toBe(200);
    expect(granted.body.reputation_exempt).toBe(true);

    const revoked = await http
      .put(`/api/_super/businesses/${business.id}`, { reputation_exempt: false })
      .set(bearer(superAdmin.token));

    expect(revoked.status).toBe(200);
    expect(revoked.body.reputation_exempt).toBe(false);
  });

  it("solo el super admin puede autorizarla", async () => {
    const user = await registerUser(app, { phone: "3355550002", first: "Usuario" });
    const res = await http
      .put(`/api/_super/businesses/${business.id}`, { reputation_exempt: true })
      .set(bearer(user.token));

    expect(res.status).toBe(403);
  });
});

describe("super: tiempo de entrega estimado", () => {
  it("guarda el tiempo de entrega y lo expone en la tienda", async () => {
    const res = await http
      .put(`/api/_super/businesses/${business.id}`, { delivery_time_estimate: "30-45 min" })
      .set(bearer(superAdmin.token));

    expect(res.status).toBe(200);
    expect(res.body.delivery_time_estimate).toBe("30-45 min");

    const storefront = await http.get(`/api/businesses/${business.slug}`);
    expect(storefront.body.business.delivery_time_estimate).toBe("30-45 min");
  });

  it("rechaza un tiempo de entrega mayor a 120 caracteres", async () => {
    const res = await http
      .put(`/api/_super/businesses/${business.id}`, { delivery_time_estimate: "x".repeat(121) })
      .set(bearer(superAdmin.token));

    expect(res.status).toBe(400);
  });
});

describe("super: despublicar negocio", () => {
  it("despublica y publica de nuevo, quitando la página pública", async () => {
    const removed = await http
      .put(`/api/_super/businesses/${business.id}`, { active: false })
      .set(bearer(superAdmin.token));

    expect(removed.status).toBe(200);
    expect(removed.body.active).toBe(false);

    expect((await http.get(`/api/businesses/${business.slug}`)).status).toBe(404);
    const directory = await http.get("/api/businesses");
    expect(directory.body.map((b) => b.slug)).not.toContain(business.slug);

    const restored = await http
      .put(`/api/_super/businesses/${business.id}`, { active: true })
      .set(bearer(superAdmin.token));
    expect(restored.body.active).toBe(true);

    expect((await http.get(`/api/businesses/${business.slug}`)).status).toBe(200);
  });
});
