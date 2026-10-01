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
  superAdmin = await registerUser(app, { phone: "3377770001", first: "Super" });
  await makeSuperAdmin(pool, superAdmin.uid);
  business = await createBusiness(pool, { name: "Abarrotes" });
});

describe("super: comisión y precios públicos", () => {
  it("solo el super admin accede a los settings", async () => {
    const user = await registerUser(app, { phone: "3377770002", first: "Cliente" });
    expect((await http.get("/api/_super/settings").set(bearer(user.token))).status).toBe(403);
    expect((await http.get("/api/_super/settings").set(bearer(superAdmin.token))).status).toBe(200);
  });

  it("actualiza la comisión global", async () => {
    const res = await http
      .put("/api/_super/settings", { commission_rate: 5 })
      .set(bearer(superAdmin.token));
    expect(res.status).toBe(200);
    expect(res.body.commission_rate).toBe(5);

    const get = await http.get("/api/_super/settings").set(bearer(superAdmin.token));
    expect(get.body.commission_rate).toBe(5);
  });

  it("rechaza comisiones inválidas", async () => {
    const bad = await http
      .put("/api/_super/settings", { commission_rate: 150 })
      .set(bearer(superAdmin.token));
    expect(bad.status).toBe(400);
  });

  it("actualiza el modo de precio", async () => {
    const res = await http
      .put("/api/_super/settings", { pricing_mode: "per_product" })
      .set(bearer(superAdmin.token));
    expect(res.status).toBe(200);
    expect(res.body.pricing_mode).toBe("per_product");

    const get = await http.get("/api/_super/settings").set(bearer(superAdmin.token));
    expect(get.body.pricing_mode).toBe("per_product");
  });

  it("rechaza modos de precio inválidos", async () => {
    const bad = await http
      .put("/api/_super/settings", { pricing_mode: "nope" })
      .set(bearer(superAdmin.token));
    expect(bad.status).toBe(400);
    expect(bad.body.code).toBe("invalid_pricing_mode");
  });

  it("en per_product el storefront infla el producto", async () => {
    await http
      .put("/api/_super/settings", { commission_rate: 5, pricing_mode: "per_product" })
      .set(bearer(superAdmin.token));
    await createProduct(pool, business.id, { name: "Pechuga", price: 27, unit: "kg" });

    const res = await http.get(`/api/businesses/${business.slug}`);
    expect(res.status).toBe(200);
    const pechuga = res.body.products.find((p) => p.name === "Pechuga");
    expect(Number(pechuga.price)).toBe(29);
  });

  it("en order_service el storefront muestra el precio base", async () => {
    await http
      .put("/api/_super/settings", { commission_rate: 5, pricing_mode: "order_service" })
      .set(bearer(superAdmin.token));
    await createProduct(pool, business.id, { name: "Pechuga", price: 27, unit: "kg" });

    const res = await http.get(`/api/businesses/${business.slug}`);
    expect(res.status).toBe(200);
    const pechuga = res.body.products.find((p) => p.name === "Pechuga");
    expect(Number(pechuga.price)).toBe(27);
  });
});
