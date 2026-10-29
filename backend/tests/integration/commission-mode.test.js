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

const setMode = (mode) =>
  http.put("/api/_super/settings", { commission_mode: mode }).set(bearer(superAdmin.token));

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
    "INSERT INTO settings (key, value) VALUES ('commission_rate','15'), ('store_commission_rate','5') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value"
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
    riskPct: 10,
  });
});

describe("modo de comisión configurable", () => {
  it("guarda y valida el modo de comisión", async () => {
    const updated = await setMode("driver_risk");
    expect(updated.status).toBe(200);
    expect(updated.body.commission_mode).toBe("driver_risk");

    const get = await http.get("/api/_super/settings").set(bearer(superAdmin.token));
    expect(get.body.commission_mode).toBe("driver_risk");

    const config = await http.get("/api/config");
    expect(config.body.commission_mode).toBe("driver_risk");

    const invalid = await setMode("otro");
    expect(invalid.status).toBe(400);
    expect(invalid.body.code).toBe("invalid_commission_mode");
  });

  it("usa driver_risk y sin comisión por defecto", async () => {
    const config = await http.get("/api/config");
    expect(config.body.commission_mode).toBe("driver_risk");

    const res = await http
      .post("/api/orders/quote", orderPayload({ driver_id: undefined }))
      .set(bearer(customer.token));
    expect(res.status).toBe(200);
    expect(res.body.commission_mode).toBe("driver_risk");
    expect(res.body.commission_amount).toBe(0);
    expect(res.body.business_commission_amount).toBe(0);
    expect(res.body.total).toBe(res.body.subtotal);
  });

  it("en modo platform mantiene comisión de plataforma y envío por bloques", async () => {
    await setMode("platform");
    const res = await http.post("/api/orders/quote", orderPayload()).set(bearer(customer.token));

    expect(res.status).toBe(200);
    expect(res.body.commission_mode).toBe("platform");
    expect(res.body.commission_amount).toBe(15);
    expect(res.body.risk_fee_amount).toBe(0);
    expect(res.body.delivery_fee).toBe(10);
    expect(res.body.total).toBe(125);
  });

  it("en modo driver_risk no cobra comisión y suma riesgo sobre el subtotal", async () => {
    await setMode("driver_risk");

    const res = await http.post("/api/orders/quote", orderPayload()).set(bearer(customer.token));

    expect(res.status).toBe(200);
    expect(res.body.commission_mode).toBe("driver_risk");
    expect(res.body.commission_amount).toBe(0);
    expect(res.body.commission_rate).toBeNull();
    expect(res.body.risk_fee_rate).toBe(10);
    expect(res.body.risk_fee_amount).toBe(10);
    expect(res.body.delivery_fee).toBe(20);
    expect(res.body.total).toBe(120);
  });

  it("redondea el riesgo hacia arriba", async () => {
    await setMode("driver_risk");
    const oddProduct = await createProduct(pool, business.id, { name: "Caro", price: 105 });

    const res = await http
      .post(
        "/api/orders/quote",
        orderPayload({ items: [{ product_id: oddProduct.id, quantity: 1 }] })
      )
      .set(bearer(customer.token));

    expect(res.body.subtotal).toBe(105);
    expect(res.body.risk_fee_amount).toBe(11);
    expect(res.body.delivery_fee).toBe(21);
    expect(res.body.total).toBe(126);
  });

  it("crea y acepta el pedido con el riesgo del repartidor", async () => {
    await setMode("driver_risk");

    const created = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));
    expect(created.status).toBe(201);
    expect(created.body.commission_mode).toBe("driver_risk");
    expect(created.body.commission_amount).toBe(0);
    expect(created.body.risk_fee_amount).toBe(10);
    expect(created.body.delivery_fee).toBe(20);
    expect(created.body.total).toBe(120);

    const accepted = await http
      .post(`/api/driver/orders/${created.body.id}/accept`)
      .set(bearer(driverUser.token));
    expect(accepted.status).toBe(200);
    expect(accepted.body.delivery_fee).toBe(20);
    expect(accepted.body.total).toBe(120);
    expect(accepted.body.earnings_breakdown.risk_fee).toBe(10);
    expect(accepted.body.earnings_breakdown.commission).toBe(0);
    expect(accepted.body.earnings_breakdown.total).toBe(20);
  });

  it("lista al repartidor con el riesgo incluido cuando se envía el subtotal", async () => {
    await setMode("driver_risk");

    const res = await http
      .get(
        `/api/orders/available-drivers?business_id=${business.id}&address_id=${address.id}&subtotal=100`
      )
      .set(bearer(customer.token));

    expect(res.status).toBe(200);
    expect(res.body[0].delivery_fee).toBe(20);
    expect(res.body[0].distance_fee).toBe(10);
    expect(res.body[0].risk_fee).toBe(10);
  });

  it("mantiene la venta directa sin comisión al cliente en modo driver_risk", async () => {
    await setMode("driver_risk");
    await http
      .put("/api/_super/settings", { business_commission_rate: 5 })
      .set(bearer(superAdmin.token));
    await pool.query(
      `UPDATE businesses SET direct_sales_enabled = true,
        self_fulfillment_status = 'approved',
        direct_delivery_mode = 'fixed', direct_delivery_fixed_fee = 10
       WHERE id = $1`,
      [business.id]
    );

    const res = await http
      .post("/api/orders/quote", orderPayload({ fulfillment_channel: "store" }))
      .set(bearer(customer.token));

    expect(res.status).toBe(200);
    expect(res.body.fulfillment_channel).toBe("store");
    expect(res.body.commission_mode).toBe("platform");
    expect(res.body.commission_amount).toBe(0);
    expect(res.body.business_commission_amount).toBe(5);
    expect(res.body.delivery_fee).toBe(10);
    expect(res.body.total).toBe(110);
  });

  it("conserva el snapshot del pedido al cambiar de modo", async () => {
    await setMode("platform");
    const created = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));
    expect(created.body.commission_mode).toBe("platform");
    expect(created.body.commission_amount).toBe(15);

    await setMode("driver_risk");

    const fetched = await http
      .get(`/api/orders/${created.body.id}`)
      .set(bearer(customer.token));
    expect(fetched.body.commission_mode).toBe("platform");
    expect(fetched.body.commission_amount).toBe(15);
    expect(fetched.body.total).toBe(125);
  });

  it("valida y guarda el porcentaje de riesgo del repartidor", async () => {
    const updated = await http
      .put("/api/driver/zone")
      .set(bearer(driverUser.token))
      .send({ risk_fee_pct: 7.5, delivery_block_meters: 200, delivery_block_price: 4 });

    expect(updated.status).toBe(200);
    expect(updated.body.risk_fee_pct).toBe(7.5);
    expect(updated.body.delivery_block_meters).toBe(200);
    expect(updated.body.delivery_block_price).toBe(4);

    const invalid = await http
      .put("/api/driver/zone")
      .set(bearer(driverUser.token))
      .send({ risk_fee_pct: 101 });
    expect(invalid.status).toBe(400);
    expect(invalid.body.code).toBe("invalid_risk_fee_pct");
  });
});
