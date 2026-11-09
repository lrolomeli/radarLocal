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

describe("cobro sin comisión de plataforma", () => {
  it("el setting de comisión ya no se aplica al total", async () => {
    const updated = await setPlatformFee(10);
    expect(updated.status).toBe(200);

    const res = await http.post("/api/orders/quote", orderPayload()).set(bearer(customer.token));

    expect(res.status).toBe(200);
    expect(res.body.platform_fee_rate).toBe(0);
    expect(res.body.platform_fee_amount).toBe(0);
    expect(res.body.driver_commission_rate).toBe(5);
    expect(res.body.driver_commission_amount).toBe(5);
    expect(res.body.delivery_fee).toBe(15);
    expect(res.body.service_amount).toBe(15);
    expect(res.body.total).toBe(115);
  });

  it("el repartidor recibe el 100% del servicio", async () => {
    const res = await http.post("/api/orders/quote", orderPayload()).set(bearer(customer.token));

    expect(res.body.service_amount).toBe(res.body.delivery_fee);
  });

  it("crea el pedido con snapshot de comisión en cero", async () => {
    const created = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));

    expect(created.status).toBe(201);
    expect(created.body.platform_fee_rate).toBe(0);
    expect(created.body.platform_fee_amount).toBe(0);
    expect(created.body.service_amount).toBe(15);
    expect(created.body.driver_commission_amount).toBe(5);
    expect(created.body.total).toBe(115);
    expect(created.body.fulfiller_type).toBe("driver");
  });

  it("no permite el canal legacy de entrega propia", async () => {
    const res = await http
      .post("/api/orders/quote", orderPayload({ driver_id: undefined, fulfillment_channel: "store" }))
      .set(bearer(customer.token));

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("store_channel_retired");
  });
});
