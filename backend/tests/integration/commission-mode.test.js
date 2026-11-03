import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  api,
  bearer,
  createAddress,
  createBusiness,
  createDriver,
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
let customer;
let driverUser;
let business;
let product;
let address;

const orderPayload = (overrides = {}) => ({
  business_id: business.id,
  address_id: address.id,
  driver_id: driverUser.uid,
  items: [{ product_id: product.id, quantity: 1 }],
  ...overrides,
});

const setPlatformFee = (rate) =>
  http.put("/api/_super/settings", { platform_fee_rate: rate }).set(bearer(superAdmin.token));

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  await pool.query(
    "INSERT INTO settings (key, value) VALUES ('platform_fee_rate','5') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value"
  );
  superAdmin = await registerUser(app, { phone: "3388880001", first: "Super" });
  await makeSuperAdmin(pool, superAdmin.uid);
  customer = await registerUser(app, { phone: "3388880002", first: "Cliente" });
  driverUser = await registerUser(app, { phone: "3388880003", first: "Repa" });
  business = await createBusiness(pool);
  product = await createProduct(pool, business.id, { price: 100 });
  address = await createAddress(pool, customer.uid);
  await createDriver(pool, driverUser.uid, {
    blockMeters: 10000,
    blockPrice: 10,
    riskPct: 5,
  });
});

describe("comisión unificada de Aytencargo", () => {
  it("guarda y valida la tasa de comisión", async () => {
    const updated = await setPlatformFee(5);
    expect(updated.status).toBe(200);
    expect(updated.body.platform_fee_rate).toBe(5);

    const get = await http.get("/api/_super/settings").set(bearer(superAdmin.token));
    expect(get.body.platform_fee_rate).toBe(5);

    const invalid = await setPlatformFee(150);
    expect(invalid.status).toBe(400);
    expect(invalid.body.code).toBe("invalid_platform_fee_rate");
  });

  it("cobra 5% de Aytencargo y 5% del repartidor sobre el subtotal", async () => {
    const res = await http.post("/api/orders/quote", orderPayload()).set(bearer(customer.token));

    expect(res.status).toBe(200);
    expect(res.body.commission_mode).toBe("driver_risk");
    expect(res.body.platform_fee_rate).toBe(5);
    expect(res.body.platform_fee_amount).toBe(5);
    expect(res.body.driver_commission_rate).toBe(5);
    expect(res.body.driver_commission_amount).toBe(5);
    expect(res.body.delivery_fee).toBe(15);
    expect(res.body.service_amount).toBe(15);
    expect(res.body.total).toBe(120);
  });

  it("mantiene el mismo total con una tasa de plataforma distinta", async () => {
    await setPlatformFee(10);
    const res = await http.post("/api/orders/quote", orderPayload()).set(bearer(customer.token));

    expect(res.body.platform_fee_amount).toBe(10);
    expect(res.body.driver_commission_amount).toBe(5);
    expect(res.body.service_amount).toBe(15);
    expect(res.body.total).toBe(125);
  });

  it("redondea la comisión de Aytencargo hacia arriba", async () => {
    await setPlatformFee(5);
    const oddProduct = await createProduct(pool, business.id, { name: "Caro", price: 105 });

    const res = await http
      .post(
        "/api/orders/quote",
        orderPayload({ items: [{ product_id: oddProduct.id, quantity: 1 }] })
      )
      .set(bearer(customer.token));

    expect(res.body.subtotal).toBe(105);
    expect(res.body.platform_fee_amount).toBe(6);
    expect(res.body.driver_commission_amount).toBe(6);
    expect(res.body.service_amount).toBe(16);
    expect(res.body.total).toBe(127);
  });

  it("crea el pedido con los snapshots de servicio y comisión", async () => {
    const created = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));

    expect(created.status).toBe(201);
    expect(created.body.platform_fee_rate).toBe(5);
    expect(created.body.platform_fee_amount).toBe(5);
    expect(created.body.service_amount).toBe(15);
    expect(created.body.driver_commission_amount).toBe(5);
    expect(created.body.total).toBe(120);
    expect(created.body.fulfiller_type).toBe("driver");
  });

  it("conserva el snapshot al cambiar la tasa", async () => {
    const created = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));
    await setPlatformFee(20);

    const fetched = await http
      .get(`/api/orders/${created.body.id}`)
      .set(bearer(customer.token));
    expect(fetched.body.platform_fee_rate).toBe(5);
    expect(fetched.body.platform_fee_amount).toBe(5);
  });

  it("aplica la misma comisión a la venta directa", async () => {
    await pool.query(
      "UPDATE businesses SET self_fulfillment_status = 'approved', direct_sales_enabled = true, direct_delivery_mode = 'fixed', direct_delivery_fixed_fee = 10 WHERE id = $1",
      [business.id]
    );

    const res = await http
      .post("/api/orders/quote", orderPayload({ driver_id: undefined, fulfillment_channel: "store" }))
      .set(bearer(customer.token));

    expect(res.status).toBe(200);
    expect(res.body.fulfillment_channel).toBe("store");
    expect(res.body.platform_fee_amount).toBe(5);
    expect(res.body.delivery_fee).toBe(10);
    expect(res.body.service_amount).toBe(10);
    expect(res.body.total).toBe(115);
  });
});
