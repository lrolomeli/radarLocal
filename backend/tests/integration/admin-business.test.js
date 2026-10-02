import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  api,
  bearer,
  createBusiness,
  registerUser,
  resetData,
  setupTestApp,
} from "../helpers/api.js";

let app;
let pool;
let http;
let admin;
let other;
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
  admin = await registerUser(app, { phone: "3344440001", first: "Admin" });
  other = await registerUser(app, { phone: "3344440002", first: "Otro" });
  business = await createBusiness(pool, { name: "Mi Negocio" });
  await pool.query(
    "INSERT INTO business_members (user_id, business_id, role) VALUES ($1, $2, 'admin')",
    [admin.uid, business.id]
  );
});

describe("admin: ajustes del negocio", () => {
  it("actualiza horario, ubicación, rango y categoría", async () => {
    const res = await http
      .put(`/api/admin/businesses/${business.id}`, {
        category: "frutas-verduras",
        delivery_max_distance_km: 3.5,
        timezone: "America/Mexico_City",
        hours: {
          enabled: true,
          schedules: [{ id: "s1", open: "09:00", close: "18:00" }],
          dayScheduleIds: { monday: "s1" },
        },
        address: { street: "Nueva", ext_num: "5", city: "Guadalajara", latitude: 20.67, longitude: -103.35 },
      })
      .set(bearer(admin.token));

    expect(res.status).toBe(200);
    expect(res.body.category).toBe("frutas-verduras");
    expect(Number(res.body.delivery_max_distance_km)).toBe(3.5);
    expect(res.body.address.street).toBe("Nueva");
    expect(res.body.hours.enabled).toBe(true);
  });

  it("rechaza un slug ocupado por otro negocio (409)", async () => {
    const otherBusiness = await createBusiness(pool, { name: "Otro Negocio" });
    const res = await http
      .put(`/api/admin/businesses/${business.id}`, { slug: otherBusiness.slug })
      .set(bearer(admin.token));

    expect(res.status).toBe(409);
  });

  it("actualiza el slug si está libre", async () => {
    const res = await http
      .put(`/api/admin/businesses/${business.id}`, { slug: "mi-negocio-nuevo" })
      .set(bearer(admin.token));

    expect(res.status).toBe(200);
    expect(res.body.slug).toBe("mi-negocio-nuevo");
  });

  it("pausa y reactiva la tienda sin tocar el horario", async () => {
    const paused = await http
      .put(`/api/admin/businesses/${business.id}`, { orders_paused: true })
      .set(bearer(admin.token));

    expect(paused.status).toBe(200);
    expect(paused.body.orders_paused).toBe(true);
    expect(paused.body.is_open).toBe(false);

    const resumed = await http
      .put(`/api/admin/businesses/${business.id}`, { orders_paused: false })
      .set(bearer(admin.token));

    expect(resumed.status).toBe(200);
    expect(resumed.body.orders_paused).toBe(false);
    expect(resumed.body.is_open).toBe(true);
  });

  it("el admin no puede despublicar el negocio (active ignorado)", async () => {
    const res = await http
      .put(`/api/admin/businesses/${business.id}`, { active: false })
      .set(bearer(admin.token));

    expect(res.status).toBe(200);
    expect(res.body.active).toBe(true);
  });

  it("un usuario sin acceso no puede editar el negocio (403)", async () => {
    const res = await http
      .put(`/api/admin/businesses/${business.id}`, { name: "Hack" })
      .set(bearer(other.token));

    expect(res.status).toBe(403);
  });
});
