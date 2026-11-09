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
let user;
let superAdmin;

const uniqueSlug = () => `tienda-${Math.random().toString(36).slice(2, 10)}`;

const payload = (overrides = {}) => ({
  name: "Frutería de prueba",
  slug: uniqueSlug(),
  category: "frutas-verduras",
  description: "Frutas frescas",
  address: {
    street: "Av. Hidalgo",
    ext_num: "100",
    colonia: "Centro",
    city: "Guadalajara",
    zip: "44100",
    latitude: 20.6597,
    longitude: -103.3496,
  },
  hours: { enabled: false, schedules: [], dayScheduleIds: {} },
  timezone: "America/Mexico_City",
  delivery_time_estimate: "30-45 min",
  terms_accepted: true,
  terms_version: "1.0",
  ...overrides,
});

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  user = await registerUser(app, { phone: "3355550001", first: "Dueño" });
  superAdmin = await registerUser(app, { phone: "3355550002", first: "Super" });
  await makeSuperAdmin(pool, superAdmin.uid);
});

const createBusiness = async (overrides = {}) =>
  http.post("/api/businesses", payload(overrides)).set(bearer(user.token));

describe("alta de tienda por autoservicio", () => {
  it("crea la tienda publicada, asigna admin y la expone en /me", async () => {
    const res = await createBusiness();
    expect(res.status).toBe(201);
    expect(res.body.active).toBe(true);
    expect(res.body.published_at).toBeTruthy();
    expect(res.body.publication_requested_at).toBeNull();
    expect(res.body.pickup_enabled).toBe(true);
    expect(res.body.delivery_enabled).toBe(false);

    const me = await http.get("/api/me").set(bearer(user.token));
    const business = me.body.roles.businesses.find((item) => item.id === res.body.id);
    expect(business).toBeTruthy();
    expect(business.role).toBe("admin");
    expect(business.active).toBe(true);

    const mine = await http.get("/api/admin/businesses?mine=1").set(bearer(user.token));
    expect(mine.status).toBe(200);
    expect(mine.body.map((item) => item.id)).toContain(res.body.id);
  });

  it("exige autenticación, nombre, slug, categoría, domicilio y ubicación", async () => {
    const anonymous = await http.post("/api/businesses", payload());
    expect(anonymous.status).toBe(401);

    const noName = await createBusiness({ name: "   " });
    expect(noName.status).toBe(400);

    const badSlug = await createBusiness({ slug: "slug inválido!" });
    expect(badSlug.status).toBe(400);

    const noCategory = await createBusiness({ category: "" });
    expect(noCategory.status).toBe(400);

    const noAddress = await createBusiness({ address: {} });
    expect(noAddress.status).toBe(400);

    const incompleteAddress = await createBusiness({
      address: { street: "Av. Hidalgo", ext_num: "100" },
    });
    expect(incompleteAddress.status).toBe(400);

    const noPin = await createBusiness({
      address: {
        street: "Av. Hidalgo",
        ext_num: "100",
        colonia: "Centro",
        city: "Guadalajara",
        zip: "44100",
      },
    });
    expect(noPin.status).toBe(400);
  });

  it("publica el storefront de inmediato", async () => {
    const res = await createBusiness();
    const visible = await http.get(`/api/businesses/${res.body.slug}`);
    expect(visible.status).toBe(200);
    expect(visible.body.business.id).toBe(res.body.id);
    expect(visible.body.business.pickup_enabled).toBe(true);
    expect(visible.body.business.delivery_enabled).toBe(false);
  });

  it("permite crear varias tiendas sin solicitud pendiente", async () => {
    const first = await createBusiness();
    expect(first.status).toBe(201);

    const second = await createBusiness();
    expect(second.status).toBe(201);
  });

  it("permite activar domicilio y desactivar pickup desde el panel", async () => {
    const res = await createBusiness();
    const updated = await http
      .put(`/api/admin/businesses/${res.body.id}`, {
        delivery_enabled: true,
        pickup_enabled: false,
      })
      .set(bearer(user.token));
    expect(updated.status).toBe(200);
    expect(updated.body.delivery_enabled).toBe(true);
    expect(updated.body.pickup_enabled).toBe(false);

    const visible = await http.get(`/api/businesses/${res.body.slug}`);
    expect(visible.body.business.delivery_enabled).toBe(true);
    expect(visible.body.business.pickup_enabled).toBe(false);
  });

  it("el super admin puede despublicar y volver a publicar", async () => {
    const res = await createBusiness();

    const hide = await http
      .put(`/api/_super/businesses/${res.body.id}`, { active: false })
      .set(bearer(superAdmin.token));
    expect(hide.status).toBe(200);
    expect(hide.body.active).toBe(false);

    const hidden = await http.get(`/api/businesses/${res.body.slug}`);
    expect(hidden.status).toBe(404);

    const publish = await http
      .put(`/api/_super/businesses/${res.body.id}`, { active: true })
      .set(bearer(superAdmin.token));
    expect(publish.status).toBe(200);
    expect(publish.body.active).toBe(true);

    const visible = await http.get(`/api/businesses/${res.body.slug}`);
    expect(visible.status).toBe(200);
  });
});
