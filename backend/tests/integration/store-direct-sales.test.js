import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  api,
  bearer,
  createAddress,
  createBusiness,
  createDriver,
  createProduct,
  registerUser,
  resetData,
  setupTestApp,
} from "../helpers/api.js";

let app;
let pool;
let http;
let customer;
let admin;
let driverUser;
let business;
let product;
let address;

const orderPayload = (overrides = {}) => ({
  business_id: business.id,
  address_id: address.id,
  items: [{ product_id: product.id, quantity: 1 }],
  ...overrides,
});

const updateBusiness = async (fields) => {
  const keys = Object.keys(fields);
  const values = keys.map((key) => fields[key]);
  await pool.query(
    `UPDATE businesses SET ${keys.map((key, i) => `${key} = $${i + 1}`).join(", ")} WHERE id = $${keys.length + 1}`,
    [...values, business.id]
  );
};

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  customer = await registerUser(app, { phone: "3355550001", first: "Cliente" });
  admin = await registerUser(app, { phone: "3355550002", first: "Admin" });
  driverUser = await registerUser(app, { phone: "3355550003", first: "Driver" });
  business = await createBusiness(pool, { deliveryEnabled: true, pickupEnabled: true });
  product = await createProduct(pool, business.id, { price: 5 });
  address = await createAddress(pool, customer.uid);
  await pool.query(
    "INSERT INTO business_members (user_id, business_id, role) VALUES ($1, $2, 'admin')",
    [admin.uid, business.id]
  );
});

describe("canales de entrega", () => {
  it("cotiza domicilio con Aytencargo sin comisión de plataforma", async () => {
    const res = await http
      .post("/api/orders/quote", orderPayload({ fulfillment_channel: "aytencargo" }))
      .set(bearer(customer.token));

    expect(res.status).toBe(200);
    expect(res.body.fulfillment_channel).toBe("aytencargo");
    expect(res.body.platform_fee_rate).toBe(0);
    expect(res.body.platform_fee_amount).toBe(0);
    expect(res.body.commission_amount).toBe(0);
    expect(res.body.delivery_fee).toBe(0);
    expect(res.body.total).toBe(5);
  });

  it("cotiza pickup sin dirección ni envío", async () => {
    const res = await http
      .post("/api/orders/quote", {
        business_id: business.id,
        items: [{ product_id: product.id, quantity: 1 }],
        fulfillment_channel: "pickup",
      })
      .set(bearer(customer.token));

    expect(res.status).toBe(200);
    expect(res.body.fulfillment_channel).toBe("pickup");
    expect(res.body.delivery_fee).toBe(0);
    expect(res.body.service_amount).toBe(0);
    expect(res.body.platform_fee_amount).toBe(0);
    expect(res.body.total).toBe(5);
  });

  it("usa pickup por defecto si el negocio no tiene domicilio", async () => {
    await updateBusiness({ delivery_enabled: false, pickup_enabled: true });

    const res = await http
      .post("/api/orders/quote", {
        business_id: business.id,
        items: [{ product_id: product.id, quantity: 1 }],
      })
      .set(bearer(customer.token));

    expect(res.status).toBe(200);
    expect(res.body.fulfillment_channel).toBe("pickup");
  });

  it("rechaza domicilio si el negocio no lo habilitó", async () => {
    await updateBusiness({ delivery_enabled: false, pickup_enabled: true });

    const res = await http
      .post("/api/orders/quote", orderPayload({ fulfillment_channel: "aytencargo" }))
      .set(bearer(customer.token));

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("delivery_disabled");
  });

  it("rechaza pickup si el negocio es solo delivery", async () => {
    await updateBusiness({
      delivery_enabled: true,
      pickup_enabled: false,
      fulfillment_mode: "delivery",
    });

    const res = await http
      .post("/api/orders/quote", orderPayload({ fulfillment_channel: "pickup" }))
      .set(bearer(customer.token));

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("pickup_disabled");
  });

  it("rechaza el canal legacy de entrega propia", async () => {
    const res = await http
      .post("/api/orders/quote", orderPayload({ fulfillment_channel: "store" }))
      .set(bearer(customer.token));

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("store_channel_retired");
  });

  it("crea un pedido pickup sin dirección y con total sin comisión", async () => {
    const res = await http
      .post("/api/orders", {
        business_id: business.id,
        items: [{ product_id: product.id, quantity: 1 }],
        fulfillment_channel: "pickup",
      })
      .set(bearer(customer.token));

    expect(res.status).toBe(201);
    expect(res.body.fulfillment_channel).toBe("pickup");
    expect(res.body.address_id).toBeNull();
    expect(res.body.service_amount).toBe(0);
    expect(res.body.platform_fee_amount).toBe(0);
    expect(res.body.total).toBe(5);
  });

  it("el repartidor recibe el 100% del servicio sin comisión de plataforma", async () => {
    await createDriver(pool, driverUser.uid, { blockMeters: 250, blockPrice: 5, riskPct: 5 });

    const res = await http
      .post("/api/orders/quote", {
        business_id: business.id,
        address_id: address.id,
        items: [{ product_id: product.id, quantity: 1 }],
        fulfillment_channel: "aytencargo",
        driver_id: driverUser.uid,
      })
      .set(bearer(customer.token));

    expect(res.status).toBe(200);
    expect(res.body.platform_fee_amount).toBe(0);
    expect(res.body.service_amount).toBe(res.body.delivery_fee);
    expect(res.body.total).toBe(5 + res.body.service_amount);
  });
});
