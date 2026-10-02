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

  it("actualiza las tarifas de envío", async () => {
    const res = await http
      .put("/api/_super/settings", {
        delivery_meters_per_peso: 50,
        delivery_peso_per_product: 2,
        delivery_peso_per_kg: 4,
      })
      .set(bearer(superAdmin.token));
    expect(res.status).toBe(200);

    const get = await http.get("/api/_super/settings").set(bearer(superAdmin.token));
    expect(get.body.delivery).toEqual({
      meters_per_peso: 50,
      peso_per_product: 2,
      peso_per_kg: 4,
    });

    const config = await http.get("/api/config");
    expect(config.body.delivery_meters_per_peso).toBe(50);
    expect(config.body.delivery_peso_per_product).toBe(2);
    expect(config.body.delivery_peso_per_kg).toBe(4);
  });

  it("rechaza tarifas de envío inválidas", async () => {
    const zeroMeters = await http
      .put("/api/_super/settings", { delivery_meters_per_peso: 0 })
      .set(bearer(superAdmin.token));
    expect(zeroMeters.status).toBe(400);
    expect(zeroMeters.body.code).toBe("invalid_delivery_meters_per_peso");

    const negativeProduct = await http
      .put("/api/_super/settings", { delivery_peso_per_product: -1 })
      .set(bearer(superAdmin.token));
    expect(negativeProduct.status).toBe(400);
    expect(negativeProduct.body.code).toBe("invalid_delivery_peso_per_product");

    const negativeKg = await http
      .put("/api/_super/settings", { delivery_peso_per_kg: -1 })
      .set(bearer(superAdmin.token));
    expect(negativeKg.status).toBe(400);
    expect(negativeKg.body.code).toBe("invalid_delivery_peso_per_kg");
  });

  it("actualiza el límite de compra por reputación", async () => {
    const res = await http
      .put("/api/_super/settings", { reputation_base_limit: 200, reputation_max_order: 2000 })
      .set(bearer(superAdmin.token));
    expect(res.status).toBe(200);

    const get = await http.get("/api/_super/settings").set(bearer(superAdmin.token));
    expect(get.body.reputation).toEqual({ base_limit: 200, limit_step: 25, max_order: 2000 });

    const customer = await registerUser(app, { phone: "3377770009", first: "Nuevo" });
    const me = await http.get("/api/me").set(bearer(customer.token));
    expect(me.status).toBe(200);
    expect(me.body.reputation.limit).toBe(200);
  });

  it("rechaza límites de reputación inválidos", async () => {
    const negative = await http
      .put("/api/_super/settings", { reputation_base_limit: -1 })
      .set(bearer(superAdmin.token));
    expect(negative.status).toBe(400);
    expect(negative.body.code).toBe("invalid_reputation_base_limit");

    const zeroMax = await http
      .put("/api/_super/settings", { reputation_max_order: 0 })
      .set(bearer(superAdmin.token));
    expect(zeroMax.status).toBe(400);
    expect(zeroMax.body.code).toBe("invalid_reputation_max_order");

    const inverted = await http
      .put("/api/_super/settings", { reputation_base_limit: 5000, reputation_max_order: 1000 })
      .set(bearer(superAdmin.token));
    expect(inverted.status).toBe(400);
    expect(inverted.body.code).toBe("invalid_reputation_limits");
  });
});
