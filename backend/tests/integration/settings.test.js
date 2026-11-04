import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  api,
  bearer,
  createAddress,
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
      .put("/api/_super/settings", { platform_fee_rate: 5 })
      .set(bearer(superAdmin.token));
    expect(res.status).toBe(200);
    expect(res.body.platform_fee_rate).toBe(5);

    const get = await http.get("/api/_super/settings").set(bearer(superAdmin.token));
    expect(get.body.platform_fee_rate).toBe(5);
  });

  it("actualiza la política de mora de la comisión", async () => {
    const res = await http
      .put("/api/_super/settings", {
        platform_fee_grace_days: 10,
        platform_fee_auto_suspend: false,
      })
      .set(bearer(superAdmin.token));
    expect(res.status).toBe(200);

    const get = await http.get("/api/_super/settings").set(bearer(superAdmin.token));
    expect(get.body.platform_fee_grace_days).toBe(10);
    expect(get.body.platform_fee_auto_suspend).toBe(false);

    const invalid = await http
      .put("/api/_super/settings", { platform_fee_grace_days: 999 })
      .set(bearer(superAdmin.token));
    expect(invalid.status).toBe(400);
    expect(invalid.body.code).toBe("invalid_platform_fee_grace_days");
  });

  it("retira la comisión de venta directa", async () => {
    const res = await http
      .put("/api/_super/settings", { store_commission_rate: 5 })
      .set(bearer(superAdmin.token));
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("nothing_to_update");
  });

  it("rechaza comisiones inválidas", async () => {
    const bad = await http
      .put("/api/_super/settings", { platform_fee_rate: 150 })
      .set(bearer(superAdmin.token));
    expect(bad.status).toBe(400);
  });

  it("el storefront muestra el precio base del producto", async () => {
    await http
      .put("/api/_super/settings", { platform_fee_rate: 5 })
      .set(bearer(superAdmin.token));
    await createProduct(pool, business.id, { name: "Pechuga", price: 27, unit: "kg" });

    const res = await http.get(`/api/businesses/${business.slug}`);
    expect(res.status).toBe(200);
    const pechuga = res.body.products.find((p) => p.name === "Pechuga");
    expect(Number(pechuga.price)).toBe(27);
  });

  it("actualiza el máximo de artículos por pedido", async () => {
    const res = await http
      .put("/api/_super/settings", { order_max_items: 25 })
      .set(bearer(superAdmin.token));
    expect(res.status).toBe(200);

    const get = await http.get("/api/_super/settings").set(bearer(superAdmin.token));
    expect(get.body.order_max_items).toBe(25);

    const config = await http.get("/api/config");
    expect(config.body.order_max_items).toBe(25);
  });

  it("rechaza un máximo de artículos inválido", async () => {
    const zero = await http
      .put("/api/_super/settings", { order_max_items: 0 })
      .set(bearer(superAdmin.token));
    expect(zero.status).toBe(400);
    expect(zero.body.code).toBe("invalid_order_max_items");

    const tooBig = await http
      .put("/api/_super/settings", { order_max_items: 5000 })
      .set(bearer(superAdmin.token));
    expect(tooBig.status).toBe(400);
    expect(tooBig.body.code).toBe("invalid_order_max_items");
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

  it("actualiza el tamaño y el precio del bloque de envío", async () => {
    const res = await http
      .put("/api/_super/settings", { delivery_block_meters: 200, delivery_block_price: 7 })
      .set(bearer(superAdmin.token));
    expect(res.status).toBe(200);

    const get = await http.get("/api/_super/settings").set(bearer(superAdmin.token));
    expect(get.body.delivery_block_meters).toBe(200);
    expect(get.body.delivery_block_price).toBe(7);
  });

  it("rechaza valores inválidos del bloque de envío", async () => {
    const zeroMeters = await http
      .put("/api/_super/settings", { delivery_block_meters: 0 })
      .set(bearer(superAdmin.token));
    expect(zeroMeters.status).toBe(400);
    expect(zeroMeters.body.code).toBe("invalid_delivery_block_meters");

    const decimalPrice = await http
      .put("/api/_super/settings", { delivery_block_price: 4.5 })
      .set(bearer(superAdmin.token));
    expect(decimalPrice.status).toBe(400);
    expect(decimalPrice.body.code).toBe("invalid_delivery_block_price");

    const huge = await http
      .put("/api/_super/settings", { delivery_block_price: 10001 })
      .set(bearer(superAdmin.token));
    expect(huge.status).toBe(400);
    expect(huge.body.code).toBe("invalid_delivery_block_price");
  });

  it("la cotización usa la configuración del bloque de envío", async () => {
    await http
      .put("/api/_super/settings", { delivery_block_meters: 100, delivery_block_price: 3 })
      .set(bearer(superAdmin.token));
    const product = await createProduct(pool, business.id, { price: 5 });
    const customer = await registerUser(app, { phone: "3377770010", first: "Cliente" });
    const address = await createAddress(pool, customer.uid);

    const quote = await http
      .post("/api/orders/quote", {
        business_id: business.id,
        address_id: address.id,
        items: [{ product_id: product.id, quantity: 1 }],
      })
      .set(bearer(customer.token));

    // El envío de Aytencargo ya no usa las tarifas globales por bloque.
    expect(quote.status).toBe(200);
    expect(quote.body.delivery_fee).toBe(0);
  });
});

describe("super: modal de la home", () => {
  it("guarda y devuelve el texto y el negocio enlazado", async () => {
    const res = await http
      .put("/api/_super/settings", {
        late_night_modal_enabled: true,
        late_night_modal_title: "Título nuevo",
        late_night_modal_body: "Línea 1\n\nLínea 2",
        late_night_modal_cta: "Abrir negocio",
        late_night_modal_business_slug: business.slug,
      })
      .set(bearer(superAdmin.token));
    expect(res.status).toBe(200);

    const get = await http.get("/api/_super/settings").set(bearer(superAdmin.token));
    expect(get.body.late_night_modal_enabled).toBe(true);
    expect(get.body.late_night_modal_title).toBe("Título nuevo");
    expect(get.body.late_night_modal_body).toBe("Línea 1\n\nLínea 2");
    expect(get.body.late_night_modal_cta).toBe("Abrir negocio");
    expect(get.body.late_night_modal_business_slug).toBe(business.slug);
  });

  it("expone el banner del negocio activo en el endpoint público", async () => {
    await pool.query("UPDATE businesses SET banner = $1 WHERE id = $2", [
      "/images/test-banner.jpg",
      business.id,
    ]);
    await http
      .put("/api/_super/settings", { late_night_modal_business_slug: business.slug })
      .set(bearer(superAdmin.token));

    const res = await http.get("/api/config/late-night-modal");
    expect(res.status).toBe(200);
    expect(res.body.enabled).toBe(true);
    expect(res.body.business).toEqual(
      expect.objectContaining({
        slug: business.slug,
        banner: "/images/test-banner.jpg",
      })
    );
  });

  it("no muestra el modal si el negocio está inactivo", async () => {
    await pool.query("UPDATE businesses SET active = false WHERE id = $1", [business.id]);
    await http
      .put("/api/_super/settings", { late_night_modal_business_slug: business.slug })
      .set(bearer(superAdmin.token));

    const res = await http.get("/api/config/late-night-modal");
    expect(res.status).toBe(200);
    expect(res.body.enabled).toBe(false);
    expect(res.body.business).toBeNull();
  });

  it("no muestra el modal si el toggle está apagado", async () => {
    await http
      .put("/api/_super/settings", {
        late_night_modal_enabled: false,
        late_night_modal_business_slug: business.slug,
      })
      .set(bearer(superAdmin.token));

    const res = await http.get("/api/config/late-night-modal");
    expect(res.status).toBe(200);
    expect(res.body.enabled).toBe(false);
  });

  it("rechaza textos vacíos o demasiado largos", async () => {
    const emptyTitle = await http
      .put("/api/_super/settings", { late_night_modal_title: " " })
      .set(bearer(superAdmin.token));
    expect(emptyTitle.status).toBe(400);
    expect(emptyTitle.body.code).toBe("invalid_late_night_modal_title");

    const longCta = await http
      .put("/api/_super/settings", { late_night_modal_cta: "x".repeat(61) })
      .set(bearer(superAdmin.token));
    expect(longCta.status).toBe(400);
    expect(longCta.body.code).toBe("invalid_late_night_modal_cta");

    const badSlug = await http
      .put("/api/_super/settings", { late_night_modal_business_slug: "slug inválido" })
      .set(bearer(superAdmin.token));
    expect(badSlug.status).toBe(400);
    expect(badSlug.body.code).toBe("invalid_late_night_modal_business_slug");
  });
});
