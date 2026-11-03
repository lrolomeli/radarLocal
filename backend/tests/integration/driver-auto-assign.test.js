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

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

const orderPayload = (overrides = {}) => ({
  business_id: business.id,
  address_id: address.id,
  items: [{ product_id: product.id, quantity: 1 }],
  ...overrides,
});

const createAutoOrder = async () =>
  http
    .post("/api/orders", orderPayload({ auto_assign: true }))
    .set(bearer(customer.token));

beforeEach(async () => {
  await resetData(pool);
  customer = await registerUser(app, { phone: "3344440001", first: "Cliente" });
  business = await createBusiness(pool);
  product = await createProduct(pool, business.id, { price: 10 });
  address = await createAddress(pool, customer.uid);
});

describe("autoasignación de repartidor", () => {
  it("crea la orden pendiente con auto_assign y sin repartidor", async () => {
    const res = await createAutoOrder();

    expect(res.status).toBe(201);
    expect(res.body.auto_assign).toBe(true);
    expect(res.body.requested_driver_id).toBeNull();
    expect(res.body.driver_id).toBeNull();
    expect(res.body.delivery_fee).toBeGreaterThan(0);
    expect(res.body.delivery_fee_estimated).toBe(true);
    expect(res.body.total).toBe(
      res.body.subtotal + res.body.delivery_fee + res.body.platform_fee_amount
    );
  });

  it("ofrece la orden al repartidor disponible al crearla", async () => {
    const driver = await registerUser(app, { phone: "3344440002", first: "Repa" });
    await createDriver(pool, driver.uid);

    const res = await createAutoOrder();

    expect(res.status).toBe(201);
    expect(res.body.requested_driver_id).toBe(driver.uid);

    const requests = await http
      .get("/api/driver/orders/requests")
      .set(bearer(driver.token));
    expect(requests.status).toBe(200);
    expect(requests.body).toHaveLength(1);
    expect(requests.body[0].id).toBe(res.body.id);

    const accepted = await http
      .post(`/api/driver/orders/${res.body.id}/accept`)
      .set(bearer(driver.token));
    expect(accepted.status).toBe(200);
    expect(accepted.body.driver_id).toBe(driver.uid);
  });

  it("envía la solicitud cuando el repartidor habilita su disponibilidad", async () => {
    const driver = await registerUser(app, { phone: "3344440003", first: "Repa" });
    await createDriver(pool, driver.uid);
    await pool.query("UPDATE drivers SET is_available = false WHERE user_id = $1", [
      driver.uid,
    ]);

    const order = await createAutoOrder();
    expect(order.body.requested_driver_id).toBeNull();

    const available = await http
      .put("/api/driver/availability", { is_available: true })
      .set(bearer(driver.token));
    expect(available.status).toBe(200);

    const { rows } = await pool.query(
      "SELECT requested_driver_id, driver_offer_expires_at FROM orders WHERE id = $1",
      [order.body.id]
    );
    expect(rows[0].requested_driver_id).toBe(driver.uid);
    expect(rows[0].driver_offer_expires_at).not.toBeNull();

    const requests = await http
      .get("/api/driver/orders/requests")
      .set(bearer(driver.token));
    expect(requests.body).toHaveLength(1);
    expect(requests.body[0].id).toBe(order.body.id);
  });

  it("no ofrece la orden a repartidores fuera de zona", async () => {
    const far = await registerUser(app, { phone: "3344440004", first: "Lejos" });
    await createDriver(pool, far.uid, { lat: 20.75, lng: -103.4 });
    await pool.query("UPDATE drivers SET is_available = false WHERE user_id = $1", [
      far.uid,
    ]);

    const order = await createAutoOrder();

    await http
      .put("/api/driver/availability", {
        is_available: true,
        base_latitude: 20.75,
        base_longitude: -103.4,
      })
      .set(bearer(far.token));

    const { rows } = await pool.query(
      "SELECT requested_driver_id FROM orders WHERE id = $1",
      [order.body.id]
    );
    expect(rows[0].requested_driver_id).toBeNull();
  });

  it("mantiene el flujo de repartidor específico", async () => {
    const driver = await registerUser(app, { phone: "3344440005", first: "Repa" });
    await createDriver(pool, driver.uid);

    const res = await http
      .post(
        "/api/orders",
        orderPayload({ driver_id: driver.uid })
      )
      .set(bearer(customer.token));

    expect(res.status).toBe(201);
    expect(res.body.auto_assign).toBe(false);
    expect(res.body.requested_driver_id).toBe(driver.uid);
    expect(res.body.delivery_fee).toBeGreaterThan(0);
  });
});
