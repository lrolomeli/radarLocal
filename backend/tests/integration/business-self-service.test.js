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

describe("alta de negocio por autoservicio", () => {
  it("crea el negocio inactivo, asigna admin y lo expone en /me", async () => {
    const res = await createBusiness();
    expect(res.status).toBe(201);
    expect(res.body.active).toBe(false);
    expect(res.body.publication_pending).toBe(true);

    const me = await http.get("/api/me").set(bearer(user.token));
    const business = me.body.roles.businesses.find((item) => item.id === res.body.id);
    expect(business).toBeTruthy();
    expect(business.role).toBe("admin");
    expect(business.active).toBe(false);

    const mine = await http
      .get("/api/admin/businesses?mine=1")
      .set(bearer(user.token));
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

  it("no publica el negocio hasta que el super admin lo activa", async () => {
    const res = await createBusiness();
    const hidden = await http.get(`/api/businesses/${res.body.slug}`);
    expect(hidden.status).toBe(404);

    const publish = await http
      .put(`/api/_super/businesses/${res.body.id}`, { active: true })
      .set(bearer(superAdmin.token));
    expect(publish.status).toBe(200);
    expect(publish.body.active).toBe(true);
    expect(publish.body.publication_requested_at).toBeNull();

    const visible = await http.get(`/api/businesses/${res.body.slug}`);
    expect(visible.status).toBe(200);
  });

  it("permite una sola solicitud pendiente por cuenta", async () => {
    const first = await createBusiness();
    expect(first.status).toBe(201);

    const second = await createBusiness();
    expect(second.status).toBe(409);
    expect(second.body.code).toBe("business_request_pending");

    await http
      .put(`/api/_super/businesses/${first.body.id}`, { active: true })
      .set(bearer(superAdmin.token));

    const third = await createBusiness();
    expect(third.status).toBe(201);
  });

  it("permite cancelar la solicitud propia y volver a crear", async () => {
    const first = await createBusiness();
    const cancelled = await http
      .delete(`/api/admin/businesses/${first.body.id}`)
      .set(bearer(user.token));
    expect(cancelled.status).toBe(200);

    const second = await createBusiness();
    expect(second.status).toBe(201);
  });

  it("no permite cancelar la solicitud de otro usuario", async () => {
    const res = await createBusiness();
    const other = await registerUser(app, { phone: "3355550003", first: "Otro" });
    const denied = await http
      .delete(`/api/admin/businesses/${res.body.id}`)
      .set(bearer(other.token));
    expect(denied.status).toBe(403);
  });

  it("expone las solicitudes al super admin y le permite publicarlas", async () => {
    const res = await createBusiness();
    const list = await http.get("/api/_super/businesses").set(bearer(superAdmin.token));
    const pending = list.body.find((business) => business.id === res.body.id);
    expect(pending.publication_pending).toBe(true);
    expect(pending.creator_phone).toBe("3355550001");

    const publish = await http
      .put(`/api/_super/businesses/${res.body.id}`, { active: true })
      .set(bearer(superAdmin.token));
    expect(publish.body.publication_pending).toBe(false);

    const after = await http.get("/api/_super/businesses").set(bearer(superAdmin.token));
    expect(
      after.body.find((business) => business.id === res.body.id).publication_pending
    ).toBe(false);
  });
});
