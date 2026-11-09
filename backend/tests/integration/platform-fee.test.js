import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import platformFeeService from "../../src/services/platformFeeService.js";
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
let admin;
let driverUser;
let business;
let product;
let address;

const query = (text, params) => pool.query(text, params);

const orderPayload = (overrides = {}) => ({
  business_id: business.id,
  address_id: address.id,
  items: [{ product_id: product.id, quantity: 1 }],
  ...overrides,
});

const getBusinessCommission = () =>
  http.get(`/api/_super/businesses/${business.id}/commission`).set(bearer(superAdmin.token));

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
    "INSERT INTO settings (key, value) VALUES ('platform_fee_rate','0'), ('platform_fee_auto_suspend','1'), ('platform_fee_grace_days','7') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value"
  );
  superAdmin = await registerUser(app, { phone: "3399990001", first: "Super" });
  await makeSuperAdmin(pool, superAdmin.uid);
  customer = await registerUser(app, { phone: "3399990002", first: "Cliente" });
  admin = await registerUser(app, { phone: "3399990003", first: "Admin" });
  driverUser = await registerUser(app, { phone: "3399990004", first: "Driver" });
  business = await createBusiness(pool);
  product = await createProduct(pool, business.id, { price: 100 });
  address = await createAddress(pool, customer.uid);
  await createDriver(pool, driverUser.uid);
  await pool.query(
    "INSERT INTO business_members (user_id, business_id, role) VALUES ($1, $2, 'admin')",
    [admin.uid, business.id]
  );
});

describe("ledger histórico de comisión", () => {
  it("no genera cargos en pedidos nuevos", async () => {
    const created = await http
      .post("/api/orders", orderPayload({ fulfillment_channel: "pickup" }))
      .set(bearer(customer.token));
    expect(created.status).toBe(201);
    expect(created.body.platform_fee_amount).toBe(0);

    const ledger = await getBusinessCommission();
    expect(ledger.status).toBe(200);
    expect(ledger.body.commission.balance).toBe(0);
  });

  it("createChargeOnDelivery ignora montos en cero", async () => {
    const charge = await platformFeeService.createChargeOnDelivery(query, {
      id: 999999,
      platform_fee_amount: 0,
      fulfiller_type: "driver",
      fulfiller_id: driverUser.uid,
      delivered_at: new Date(),
      payment_method: "cash",
    });
    expect(charge).toBeNull();
  });

  it("conserva la capacidad de registrar cargos históricos manualmente", async () => {
    const created = await http
      .post("/api/orders", orderPayload({ fulfillment_channel: "pickup" }))
      .set(bearer(customer.token));
    expect(created.status).toBe(201);

    await platformFeeService.createChargeOnDelivery(query, {
      id: created.body.id,
      platform_fee_amount: 5,
      fulfiller_type: "driver",
      fulfiller_id: driverUser.uid,
      delivered_at: new Date(),
      payment_method: "cash",
    });

    const ledger = await platformFeeService.getLedger(query, {
      fulfillerType: "driver",
      fulfillerId: driverUser.uid,
    });
    expect(ledger.balance).toBe(5);
  });
});
