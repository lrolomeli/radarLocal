import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  api,
  bearer,
  createBusiness,
  createProduct,
  makeSuperAdmin,
  registerUser,
  resetData,
  setupTestApp,
} from "../helpers/api.js";

let app;
let pool;
let http;
let superAdmin;

const businessPayload = (overrides = {}) => ({
  name: "Negocio del home",
  slug: `home-${Math.random().toString(36).slice(2, 10)}`,
  category: "abarrotes",
  description: "Negocio de prueba",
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
  superAdmin = await registerUser(app, { phone: "3355560001", first: "Super" });
  await makeSuperAdmin(pool, superAdmin.uid);
});

describe("home: ocultar negocios", () => {
  it("los excluye del home y de los stacks, pero no del directorio, mapa ni búsqueda", async () => {
    const hidden = await createBusiness(pool, {
      name: "Oculto",
      homePosition: 0,
    });
    const visible = await createBusiness(pool, {
      name: "Visible",
      homePosition: 1,
    });
    await createProduct(pool, hidden.id, {
      name: "Producto oculto",
      image: "/images/oculto.webp",
    });
    await createProduct(pool, visible.id, {
      name: "Producto visible",
      image: "/images/visible.webp",
    });

    const updated = await http
      .put(`/api/_super/businesses/${hidden.id}`, { home_hidden: true })
      .set(bearer(superAdmin.token));
    expect(updated.status).toBe(200);
    expect(updated.body.home_hidden).toBe(true);

    const home = await http.get("/api/businesses?home=1");
    expect(home.status).toBe(200);
    expect(home.body.map((business) => business.id)).toEqual([visible.id]);

    const directory = await http.get("/api/businesses");
    expect(directory.body.map((business) => business.id).sort()).toEqual(
      [hidden.id, visible.id].sort()
    );

    const pins = await http.get("/api/map/businesses");
    expect(pins.body.map((business) => business.id).sort()).toEqual(
      [hidden.id, visible.id].sort()
    );

    const search = await http.get("/api/businesses/products?search=Producto%20oculto");
    expect(search.body.map((product) => product.business.id)).toContain(hidden.id);

    const stacks = await http.get("/api/businesses/product-stacks");
    expect(stacks.body.map((stack) => stack.business.id)).not.toContain(hidden.id);
    expect(stacks.body.map((stack) => stack.business.id)).toContain(visible.id);
  });
});

describe("home: orden manual", () => {
  it("respeta el orden absoluto aunque un negocio esté cerrado", async () => {
    const first = await createBusiness(pool, {
      name: "Primero",
      ordersPaused: true,
      homePosition: 0,
    });
    const second = await createBusiness(pool, { name: "Segundo", homePosition: 1 });
    const third = await createBusiness(pool, { name: "Tercero", homePosition: 2 });
    for (const business of [first, second, third]) {
      await createProduct(pool, business.id, {
        name: `Producto ${business.name}`,
        image: `/images/${business.id}.webp`,
      });
    }

    const reordered = await http
      .put("/api/_super/businesses/home-order", { ids: [third.id, first.id, second.id] })
      .set(bearer(superAdmin.token));
    expect(reordered.status).toBe(200);

    const home = await http.get("/api/businesses?home=1");
    expect(home.body.map((business) => business.id)).toEqual([third.id, first.id, second.id]);
    expect(home.body[1].is_open).toBe(false);

    const stacks = await http.get("/api/businesses/product-stacks");
    expect(stacks.body.map((stack) => stack.business.id)).toEqual([
      third.id,
      first.id,
      second.id,
    ]);
  });

  it("agrega los negocios nuevos al final del orden", async () => {
    await createBusiness(pool, { name: "Uno", homePosition: 0 });
    await createBusiness(pool, { name: "Dos", homePosition: 1 });

    const created = await http
      .post("/api/_super/businesses", businessPayload())
      .set(bearer(superAdmin.token));
    expect(created.status).toBe(201);

    const home = await http.get("/api/businesses?home=1");
    expect(home.body.map((business) => business.id).at(-1)).toBe(created.body.id);
  });

  it("valida permisos y que la lista incluya todos los negocios una sola vez", async () => {
    const first = await createBusiness(pool, { name: "Uno", homePosition: 0 });
    const second = await createBusiness(pool, { name: "Dos", homePosition: 1 });

    const user = await registerUser(app, { phone: "3355560002", first: "Usuario" });
    const denied = await http
      .put("/api/_super/businesses/home-order", { ids: [second.id, first.id] })
      .set(bearer(user.token));
    expect(denied.status).toBe(403);

    const duplicated = await http
      .put("/api/_super/businesses/home-order", { ids: [first.id, first.id] })
      .set(bearer(superAdmin.token));
    expect(duplicated.status).toBe(400);

    const incomplete = await http
      .put("/api/_super/businesses/home-order", { ids: [first.id] })
      .set(bearer(superAdmin.token));
    expect(incomplete.status).toBe(400);
  });
});
