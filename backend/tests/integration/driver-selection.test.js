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

beforeEach(async () => {
  await resetData(pool);
  customer = await registerUser(app, { phone: "3334440001", first: "Cliente" });
  business = await createBusiness(pool);
  product = await createProduct(pool, business.id, { price: 10 });
  address = await createAddress(pool, customer.uid);
});

const createSelectedOrder = async (driverId) => {
  const res = await http
    .post("/api/orders", {
      business_id: business.id,
      address_id: address.id,
      driver_id: driverId,
      items: [{ product_id: product.id, quantity: 1 }],
    })
    .set(bearer(customer.token));
  return res;
};

describe("selección de repartidor", () => {
  it("guarda y devuelve la zona y la fórmula del repartidor", async () => {
    const driver = await registerUser(app, { phone: "3334440002", first: "Repa" });
    await createDriver(pool, driver.uid);

    const updated = await http
      .put("/api/driver/zone")
      .set(bearer(driver.token))
      .send({
        service_radius_km: 7.5,
        delivery_block_meters: 300,
        delivery_block_price: 6,
        risk_fee_pct: 12,
      });

    expect(updated.status).toBe(200);
    expect(updated.body.service_radius_km).toBe(7.5);
    expect(updated.body.delivery_block_meters).toBe(300);
    expect(updated.body.delivery_block_price).toBe(6);
    expect(updated.body.risk_fee_pct).toBe(12);
  });

  it("lista solo repartidores que cubren negocio y cliente, con su precio", async () => {
    const near = await registerUser(app, { phone: "3334440003", first: "Cerca" });
    const far = await registerUser(app, { phone: "3334440004", first: "Lejos" });
    await createDriver(pool, near.uid);
    await createDriver(pool, far.uid, { lat: 20.75, lng: -103.4 });

    const res = await http
      .get(`/api/orders/available-drivers?business_id=${business.id}&address_id=${address.id}`)
      .set(bearer(customer.token));
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].id).toBe(near.uid);
    expect(res.body[0].delivery_fee).toBeGreaterThan(0);
    expect(res.body[0].level).toBe(0);
    expect(res.body[0].rating_average).toBeNull();
    expect(res.body[0].rating_count).toBe(0);
    expect(res.body[0].total_distance_km).toBeGreaterThan(0);
    expect(res.body[0].distance_to_store_km).toBeGreaterThan(0);
    expect(res.body[0].distance_to_customer_km).toBeGreaterThan(0);
  });

  it("crea el pedido con repartidor elegido, notifica solo a él y recalcula al aceptar", async () => {
    const chosen = await registerUser(app, { phone: "3334440005", first: "Elegido" });
    const other = await registerUser(app, { phone: "3334440006", first: "Otro" });
    await createDriver(pool, chosen.uid);
    await createDriver(pool, other.uid);

    const available = await http
      .get(`/api/orders/available-drivers?business_id=${business.id}&address_id=${address.id}&subtotal=10`)
      .set(bearer(customer.token));
    const selected = available.body.find((driver) => driver.id === chosen.uid);
    expect(selected).toBeTruthy();

    const created = await createSelectedOrder(chosen.uid);
    expect(created.status).toBe(201);
    expect(created.body.requested_driver_id).toBe(chosen.uid);
    expect(created.body.driver_id).toBeNull();
    expect(created.body.delivery_fee).toBe(selected.delivery_fee);
    expect(created.body.total).toBe(
      created.body.subtotal + created.body.delivery_fee + created.body.platform_fee_amount
    );

    const { rows: notifications } = await pool.query(
      "SELECT recipient FROM notifications WHERE order_id = $1 AND event = 'order_available'",
      [created.body.id]
    );
    expect(notifications).toHaveLength(1);
    expect(notifications[0].recipient).toBe(chosen.email);

    const denied = await http
      .post(`/api/driver/orders/${created.body.id}/accept`)
      .set(bearer(other.token));
    expect(denied.status).toBe(403);
    expect(denied.body.code).toBe("requested_for_other_driver");

    const accepted = await http
      .post(`/api/driver/orders/${created.body.id}/accept`)
      .set(bearer(chosen.token));
    expect(accepted.status).toBe(200);
    expect(accepted.body.driver_id).toBe(chosen.uid);
    expect(accepted.body.requested_driver_id).toBeNull();
    expect(accepted.body.delivery_fee).toBe(selected.delivery_fee);
  });

  it("rechazar una solicitud directa la devuelve al pool con penalización y envío estimado", async () => {
    const driver = await registerUser(app, { phone: "3334440007", first: "Repa" });
    await createDriver(pool, driver.uid);
    const created = await createSelectedOrder(driver.uid);
    expect(created.body.delivery_fee).toBeGreaterThan(0);

    const rejected = await http
      .post(`/api/driver/orders/${created.body.id}/reject`)
      .set(bearer(driver.token));
    expect(rejected.status).toBe(200);
    expect(rejected.body.requested_driver_id).toBeNull();
    expect(rejected.body.delivery_fee).toBeGreaterThan(0);
    expect(rejected.body.delivery_fee_estimated).toBe(true);

    const me = await http.get("/api/driver/me").set(bearer(driver.token));
    expect(me.body.level).toBe(0);
    expect(me.body.level_points).toBe(0);

    const { rows } = await pool.query(
      "SELECT total, delivery_fee_estimated FROM orders WHERE id = $1",
      [created.body.id]
    );
    expect(rows[0].delivery_fee_estimated).toBe(true);
    expect(Number(rows[0].total)).toBeGreaterThan(created.body.subtotal);
  });

  it("expira la solicitud y deja el pedido sin asignar con envío estimado", async () => {
    const driver = await registerUser(app, { phone: "3334440008", first: "Repa" });
    await createDriver(pool, driver.uid);
    const created = await createSelectedOrder(driver.uid);

    await pool.query(
      "UPDATE orders SET driver_offer_expires_at = now() - interval '1 minute' WHERE id = $1",
      [created.body.id]
    );
    await http.get("/api/driver/me").set(bearer(driver.token));

    const { rows } = await pool.query(
      "SELECT requested_driver_id, delivery_fee, total FROM orders WHERE id = $1",
      [created.body.id]
    );
    expect(rows[0].requested_driver_id).toBeNull();
    expect(Number(rows[0].delivery_fee)).toBeGreaterThan(0);
    expect(Number(rows[0].total)).toBeGreaterThan(created.body.subtotal);
  });

  it("crea un pedido sin asignar con envío 0 cuando no hay repartidores", async () => {
    const quote = await http
      .post("/api/orders/quote", {
        business_id: business.id,
        address_id: address.id,
        items: [{ product_id: product.id, quantity: 2 }],
      })
      .set(bearer(customer.token));
    expect(quote.status).toBe(200);
    expect(quote.body.delivery_fee).toBe(0);

    const created = await http
      .post("/api/orders", {
        business_id: business.id,
        address_id: address.id,
        items: [{ product_id: product.id, quantity: 2 }],
      })
      .set(bearer(customer.token));
    expect(created.status).toBe(201);
    expect(created.body.delivery_fee).toBe(0);
    expect(created.body.requested_driver_id).toBeNull();
    expect(created.body.driver_id).toBeNull();
  });
  it("solo muestra en solicitudes los pedidos dirigidos a ese repartidor", async () => {
    const chosen = await registerUser(app, { phone: "3334440009", first: "Elegido" });
    const other = await registerUser(app, { phone: "3334440010", first: "Otro" });
    await createDriver(pool, chosen.uid);
    await createDriver(pool, other.uid);

    const created = await createSelectedOrder(chosen.uid);
    expect(created.status).toBe(201);

    const chosenRequests = await http
      .get("/api/driver/orders/requests")
      .set(bearer(chosen.token));
    expect(chosenRequests.status).toBe(200);
    expect(chosenRequests.body).toHaveLength(1);
    expect(chosenRequests.body[0].id).toBe(created.body.id);
    expect(chosenRequests.body[0].requested_to_me).toBe(true);
    expect(chosenRequests.body[0].offer_expires_at).toBeTruthy();

    const otherRequests = await http
      .get("/api/driver/orders/requests")
      .set(bearer(other.token));
    expect(otherRequests.body).toHaveLength(0);

    const unassigned = await http
      .post("/api/orders", {
        business_id: business.id,
        address_id: address.id,
        items: [{ product_id: product.id, quantity: 1 }],
      })
      .set(bearer(customer.token));
    expect(unassigned.status).toBe(201);

    const afterPool = await http
      .get("/api/driver/orders/requests")
      .set(bearer(chosen.token));
    expect(afterPool.body).toHaveLength(1);
    expect(afterPool.body[0].id).toBe(created.body.id);
  });

});
