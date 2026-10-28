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

describe("super: pausar pedidos", () => {
  it("pausa y reanuda los pedidos sin despublicar el negocio", async () => {
    const paused = await http
      .put(`/api/_super/businesses/${business.id}`, { orders_paused: true })
      .set(bearer(superAdmin.token));

    expect(paused.status).toBe(200);
    expect(paused.body.orders_paused).toBe(true);
    expect(paused.body.active).toBe(true);

    const storefront = await http.get(`/api/businesses/${business.slug}`);
    expect(storefront.body.business.orders_paused).toBe(true);

    const resumed = await http
      .put(`/api/_super/businesses/${business.id}`, { orders_paused: false })
      .set(bearer(superAdmin.token));
    expect(resumed.body.orders_paused).toBe(false);
  });
});

describe("super: alta de negocio", () => {
  const payload = (overrides = {}) => ({
    name: "Negocio del super",
    slug: `super-${Math.random().toString(36).slice(2, 10)}`,
    category: "abarrotes",
    description: "Creado por super admin",
    address: {
      street: "Av. Juárez",
      ext_num: "10",
      colonia: "Centro",
      city: "Guadalajara",
      zip: "44100",
      latitude: 20.67,
      longitude: -103.35,
    },
    hours: { enabled: false, schedules: [], dayScheduleIds: {} },
    timezone: "America/Mexico_City",
    delivery_max_distance_km: 3,
    delivery_time_estimate: "20-30 min",
    ...overrides,
  });

  it("crea el negocio publicado, sin membresía y visible en el directorio", async () => {
    const res = await http
      .post("/api/_super/businesses", payload())
      .set(bearer(superAdmin.token));

    expect(res.status).toBe(201);
    expect(res.body.active).toBe(true);
    expect(res.body.publication_pending).toBe(false);

    const detail = await http
      .get(`/api/_super/businesses/${res.body.id}`)
      .set(bearer(superAdmin.token));
    expect(detail.body.members).toHaveLength(0);

    const storefront = await http.get(`/api/businesses/${res.body.slug}`);
    expect(storefront.status).toBe(200);
  });

  it("rechaza el alta sin categoría, domicilio o ubicación", async () => {
    const noCategory = await http
      .post("/api/_super/businesses", payload({ category: "" }))
      .set(bearer(superAdmin.token));
    expect(noCategory.status).toBe(400);

    const noAddress = await http
      .post("/api/_super/businesses", payload({ address: {} }))
      .set(bearer(superAdmin.token));
    expect(noAddress.status).toBe(400);

    const noPin = await http
      .post("/api/_super/businesses", payload({
        address: {
          street: "Av. Juárez",
          ext_num: "10",
          colonia: "Centro",
          city: "Guadalajara",
          zip: "44100",
        },
      }))
      .set(bearer(superAdmin.token));
    expect(noPin.status).toBe(400);
  });
});
