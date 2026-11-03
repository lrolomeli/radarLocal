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

const enableSelfFulfillment = async (overrides = {}) => {
  const fields = {
    self_fulfillment_status: "approved",
    direct_sales_enabled: true,
    direct_delivery_mode: "fixed",
    direct_delivery_fixed_fee: 10,
    pickup_enabled: true,
    ...overrides,
  };
  const keys = Object.keys(fields);
  const values = keys.map((key) => fields[key]);
  await pool.query(
    `UPDATE businesses SET ${keys.map((key, i) => `${key} = $${i + 1}`).join(", ")} WHERE id = $${keys.length + 1}`,
    [...values, business.id]
  );
};

const createStoreOrder = () =>
  http.post("/api/orders", orderPayload({ fulfillment_channel: "store" })).set(bearer(customer.token));

const deliverStoreOrder = async (orderId) => {
  for (const status of ["accepted", "on_the_way", "delivered"]) {
    const res = await http
      .post(`/api/admin/businesses/${business.id}/orders/${orderId}/status`, { status })
      .set(bearer(admin.token));
    if (res.status !== 200) throw new Error(`No se pudo avanzar a ${status}: ${res.body?.error}`);
  }
};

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
    "INSERT INTO settings (key, value) VALUES ('platform_fee_rate','5'), ('platform_fee_auto_suspend','1'), ('platform_fee_grace_days','7') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value"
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

describe("comisión unificada al cumplidor", () => {
  it("solicita y aprueba el permiso de tienda independiente", async () => {
    const requested = await http
      .post(`/api/admin/businesses/${business.id}/self-fulfillment-request`)
      .set(bearer(admin.token));
    expect(requested.status).toBe(201);
    expect(requested.body.self_fulfillment_status).toBe("requested");

    const approved = await http
      .put(`/api/_super/businesses/${business.id}/self-fulfillment`, { action: "approve" })
      .set(bearer(superAdmin.token));
    expect(approved.status).toBe(200);
    expect(approved.body.self_fulfillment_status).toBe("approved");
    expect(approved.body.self_fulfillment_approved_at).not.toBeNull();
  });

  it("no genera cargo al crear y sí al entregar una venta directa", async () => {
    await enableSelfFulfillment();

    const created = await createStoreOrder();
    expect(created.status).toBe(201);
    expect(created.body.platform_fee_rate).toBe(5);
    expect(created.body.platform_fee_amount).toBe(5);

    const before = await getBusinessCommission();
    expect(before.status).toBe(200);
    expect(before.body.commission.balance).toBe(0);

    await deliverStoreOrder(created.body.id);

    const after = await getBusinessCommission();
    expect(after.body.commission.balance).toBe(5);
    expect(after.body.commission.overdue).toBe(0);
  });

  it("registra pagos y rechaza sobrepagos", async () => {
    await enableSelfFulfillment();
    const created = await createStoreOrder();
    await deliverStoreOrder(created.body.id);

    const partial = await http
      .post(`/api/_super/businesses/${business.id}/commission-payments`, {
        amount: 2,
        method: "cash",
        reference: "recibo-1",
      })
      .set(bearer(superAdmin.token));
    expect(partial.status).toBe(201);
    expect(partial.body.balance).toBe(3);

    const over = await http
      .post(`/api/_super/businesses/${business.id}/commission-payments`, {
        amount: 10,
      })
      .set(bearer(superAdmin.token));
    expect(over.status).toBe(400);
    expect(over.body.code).toBe("payment_exceeds_balance");

    const total = await http
      .post(`/api/_super/businesses/${business.id}/commission-payments`, {
        amount: 3,
        method: "transfer",
      })
      .set(bearer(superAdmin.token));
    expect(total.status).toBe(201);
    expect(total.body.balance).toBe(0);
  });

  it("suspende la cuenta por mora y la restaura al liquidar", async () => {
    await enableSelfFulfillment();
    const created = await createStoreOrder();
    await deliverStoreOrder(created.body.id);
    await pool.query(
      "UPDATE platform_fee_charges SET due_at = now() - interval '1 day' WHERE order_id = $1",
      [created.body.id]
    );

    const suspended = await platformFeeService.suspendOverdue(query);
    expect(suspended).toBe(1);

    const blocked = await pool.query(
      "SELECT commission_blocked FROM businesses WHERE id = $1",
      [business.id]
    );
    expect(blocked.rows[0].commission_blocked).toBe(true);

    const blockedOrder = await createStoreOrder();
    expect(blockedOrder.status).toBe(403);
    expect(blockedOrder.body.code).toBe("business_commission_blocked");

    const paid = await http
      .post(`/api/_super/businesses/${business.id}/commission-payments`, { amount: 5 })
      .set(bearer(superAdmin.token));
    expect(paid.status).toBe(201);
    expect(paid.body.restored).toBe(true);

    const restored = await pool.query(
      "SELECT commission_blocked FROM businesses WHERE id = $1",
      [business.id]
    );
    expect(restored.rows[0].commission_blocked).toBe(false);
  });

  it("no genera cargo en pedidos cancelados", async () => {
    await enableSelfFulfillment();
    const created = await createStoreOrder();
    expect(created.status).toBe(201);

    const cancelled = await http
      .post(`/api/orders/${created.body.id}/cancel`)
      .set(bearer(customer.token));
    expect(cancelled.status).toBe(200);

    const ledger = await getBusinessCommission();
    expect(ledger.body.commission.balance).toBe(0);
  });

  it("registra el ledger del repartidor con el mismo modelo", async () => {
    const created = await http
      .post("/api/orders", orderPayload())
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

    const paid = await http
      .post(`/api/_super/users/${driverUser.uid}/commission-payments`, { amount: 5 })
      .set(bearer(superAdmin.token));
    expect(paid.status).toBe(201);
    expect(paid.body.balance).toBe(0);
  });

  it("permite suspender y restaurar manualmente", async () => {
    await enableSelfFulfillment();

    const suspended = await http
      .put(`/api/_super/businesses/${business.id}/self-fulfillment`, {
        action: "suspend",
        reason: "manual",
      })
      .set(bearer(superAdmin.token));
    expect(suspended.status).toBe(200);
    expect(suspended.body.self_fulfillment_status).toBe("suspended");

    const restored = await http
      .put(`/api/_super/businesses/${business.id}/self-fulfillment`, { action: "restore" })
      .set(bearer(superAdmin.token));
    expect(restored.status).toBe(200);
    expect(restored.body.self_fulfillment_status).toBe("approved");
  });
});
