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
let business;
let product;
let address;

const orderPayload = (overrides = {}) => ({
  business_id: business.id,
  address_id: address.id,
  items: [{ product_id: product.id, quantity: 1 }],
  ...overrides,
});

const createAutoOrder = () =>
  http.post("/api/orders", orderPayload({ auto_assign: true })).set(bearer(customer.token));

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  customer = await registerUser(app, { phone: "3345550001", first: "Cliente" });
  business = await createBusiness(pool);
  product = await createProduct(pool, business.id, { price: 100 });
  address = await createAddress(pool, customer.uid);
});

describe("envío estimado y espera", () => {
  it("estima el envío en autoasignación sin repartidores", async () => {
    const quote = await http
      .post("/api/orders/quote", orderPayload({ auto_assign: true }))
      .set(bearer(customer.token));

    expect(quote.status).toBe(200);
    expect(quote.body.delivery_fee_estimated).toBe(true);
    expect(quote.body.delivery_fee).toBeGreaterThan(0);
    expect(quote.body.total).toBe(
      quote.body.subtotal + quote.body.delivery_fee + quote.body.platform_fee_amount
    );

    const created = await createAutoOrder();
    expect(created.status).toBe(201);
    expect(created.body.delivery_fee_estimated).toBe(true);
    expect(created.body.delivery_fee).toBe(quote.body.delivery_fee);
    expect(created.body.total).toBe(
      created.body.subtotal + created.body.delivery_fee + created.body.platform_fee_amount
    );
  });

  it("reemplaza el envío estimado por el real al aceptar", async () => {
    const driver = await registerUser(app, { phone: "3345550002", first: "Repa" });
    await createDriver(pool, driver.uid);

    const created = await createAutoOrder();
    expect(created.body.delivery_fee_estimated).toBe(true);

    const accepted = await http
      .post(`/api/driver/orders/${created.body.id}/accept`)
      .set(bearer(driver.token));
    expect(accepted.status).toBe(200);
    expect(accepted.body.delivery_fee_estimated).toBe(false);
    expect(accepted.body.total).toBe(
      accepted.body.subtotal + accepted.body.delivery_fee + accepted.body.platform_fee_amount
    );
  });

  it("acumula bono por espera y lo paga al entregar", async () => {
    const driver = await registerUser(app, { phone: "3345550003", first: "Repa" });
    await createDriver(pool, driver.uid);

    const created = await createAutoOrder();
    await pool.query(
      "UPDATE orders SET created_at = now() - interval '17 minutes' WHERE id = $1",
      [created.body.id]
    );

    const accepted = await http
      .post(`/api/driver/orders/${created.body.id}/accept`)
      .set(bearer(driver.token));
    expect(accepted.status).toBe(200);
    expect(accepted.body.driver_wait_bonus_points).toBe(3);

    await http
      .post(`/api/driver/orders/${created.body.id}/at-store`)
      .set(bearer(driver.token));
    await http
      .post(`/api/driver/orders/${created.body.id}/on-the-way`)
      .set(bearer(driver.token));
    await http
      .post(`/api/driver/orders/${created.body.id}/arrived`)
      .set(bearer(driver.token));

    const { rows } = await pool.query("SELECT delivery_code FROM orders WHERE id = $1", [
      created.body.id,
    ]);
    const delivered = await http
      .post(`/api/driver/orders/${created.body.id}/delivered`)
      .set(bearer(driver.token))
      .send({ code: rows[0].delivery_code });
    expect(delivered.status).toBe(200);
    const { rows: pointsRows } = await pool.query(
      "SELECT driver_points_awarded, driver_wait_bonus_points FROM orders WHERE id = $1",
      [created.body.id]
    );
    expect(Number(pointsRows[0].driver_wait_bonus_points)).toBe(3);
    expect(Number(pointsRows[0].driver_points_awarded)).toBe(33);
  });

  it("declinar resta 20 puntos y reofrece al siguiente repartidor", async () => {
    const first = await registerUser(app, { phone: "3345550004", first: "Uno" });
    const second = await registerUser(app, { phone: "3345550005", first: "Dos" });
    await createDriver(pool, first.uid);
    await createDriver(pool, second.uid);
    await pool.query("UPDATE drivers SET level_points = 100, level = 3 WHERE user_id = $1", [
      first.uid,
    ]);

    const created = await http
      .post("/api/orders", orderPayload({ driver_id: first.uid }))
      .set(bearer(customer.token));
    expect(created.status).toBe(201);

    const rejected = await http
      .post(`/api/driver/orders/${created.body.id}/reject`)
      .set(bearer(first.token));
    expect(rejected.status).toBe(200);

    const { rows } = await pool.query(
      "SELECT level_points FROM drivers WHERE user_id = $1",
      [first.uid]
    );
    expect(Number(rows[0].level_points)).toBe(80);

    const { rows: orderRows } = await pool.query(
      "SELECT auto_assign, requested_driver_id, delivery_fee_estimated FROM orders WHERE id = $1",
      [created.body.id]
    );
    expect(orderRows[0].auto_assign).toBe(true);
    expect(orderRows[0].requested_driver_id).toBe(second.uid);
    expect(orderRows[0].delivery_fee_estimated).toBe(true);
  });

  it("permite cancelar sin repartidor y bloquea después de asignado", async () => {
    const driver = await registerUser(app, { phone: "3345550006", first: "Repa" });
    await createDriver(pool, driver.uid);

    const first = await createAutoOrder();
    const cancelled = await http
      .post(`/api/orders/${first.body.id}/cancel`)
      .set(bearer(customer.token));
    expect(cancelled.status).toBe(200);

    const second = await createAutoOrder();
    await http
      .post(`/api/driver/orders/${second.body.id}/accept`)
      .set(bearer(driver.token));

    const blocked = await http
      .post(`/api/orders/${second.body.id}/cancel`)
      .set(bearer(customer.token));
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe("order_not_pending");
  });
});
