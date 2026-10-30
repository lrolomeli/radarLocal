import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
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

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADUlEQVQImWNgYGBgAAAABQABh6FO1AAAAABJRU5ErkJggg==",
  "base64"
);

let app;
let pool;
let http;
let customer;
let driver;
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
  customer = await registerUser(app, { phone: "3338880001", first: "Cliente" });
  driver = await registerUser(app, { phone: "3338880002", first: "Repa" });
  business = await createBusiness(pool);
  product = await createProduct(pool, business.id, { price: 5, stock: 20 });
  address = await createAddress(pool, customer.uid);
  await createDriver(pool, driver.uid);
});

const newOrder = async () => {
  const res = await http
    .post("/api/orders", {
      business_id: business.id,
      address_id: address.id,
      items: [{ product_id: product.id, quantity: 1 }],
    })
    .set(bearer(customer.token));
  return res.body;
};

const deliverOrder = async (order) => {
  await http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(driver.token));
  await http.post(`/api/driver/orders/${order.id}/at-store`).set(bearer(driver.token));
  await http.post(`/api/driver/orders/${order.id}/on-the-way`).set(bearer(driver.token));
  await http.post(`/api/driver/orders/${order.id}/arrived`).set(bearer(driver.token));
  return http
    .post(`/api/driver/orders/${order.id}/delivered`)
    .set(bearer(driver.token))
    .send({ code: order.delivery_code });
};

const driverProfile = () => http.get("/api/driver/me").set(bearer(driver.token));

describe("calificaciones del repartidor", () => {
  it("califica al repartidor sin modificar su nivel", async () => {
    const order = await newOrder();
    await deliverOrder(order);

    const before = await driverProfile();
    expect(before.body.level).toBe(1);
    expect(before.body.level_points).toBe(30);
    expect(before.body.rating_count).toBe(0);
    expect(before.body.rating_average).toBeNull();

    const rated = await http
      .post(`/api/orders/${order.id}/rating`)
      .set(bearer(customer.token))
      .send({ rating: 5, comment: "Muy amable" });
    expect(rated.status).toBe(201);
    expect(rated.body.driver_rating_average).toBe(5);
    expect(rated.body.driver_rating_count).toBe(1);

    const after = await driverProfile();
    expect(after.body.level).toBe(1);
    expect(after.body.level_points).toBe(30);
    expect(after.body.rating_count).toBe(1);
    expect(after.body.rating_average).toBe(5);

    const detail = await http.get(`/api/orders/${order.id}`).set(bearer(customer.token));
    expect(detail.body.order_driver_rating).toBe(5);
    expect(detail.body.order_driver_rating_comment).toBe("Muy amable");
  });

  it("promedia calificaciones y evita duplicados", async () => {
    const first = await newOrder();
    await deliverOrder(first);
    await http
      .post(`/api/orders/${first.id}/rating`)
      .set(bearer(customer.token))
      .send({ rating: 5 });

    const duplicate = await http
      .post(`/api/orders/${first.id}/rating`)
      .set(bearer(customer.token))
      .send({ rating: 4 });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe("already_rated");

    const second = await newOrder();
    await deliverOrder(second);
    await http
      .post(`/api/orders/${second.id}/rating`)
      .set(bearer(customer.token))
      .send({ rating: 4 });

    const profile = await driverProfile();
    expect(profile.body.level).toBe(2);
    expect(profile.body.level_points).toBe(54);
    expect(profile.body.rating_count).toBe(2);
    expect(profile.body.rating_average).toBe(4.5);
  });

  it("solo el cliente dueño puede calificar un pedido entregado", async () => {
    const order = await newOrder();
    const other = await registerUser(app, { phone: "3338880003", first: "Otro" });

    const pending = await http
      .post(`/api/orders/${order.id}/rating`)
      .set(bearer(customer.token))
      .send({ rating: 5 });
    expect(pending.status).toBe(403);
    expect(pending.body.code).toBe("order_not_delivered");

    await deliverOrder(order);

    const foreign = await http
      .post(`/api/orders/${order.id}/rating`)
      .set(bearer(other.token))
      .send({ rating: 5 });
    expect(foreign.status).toBe(403);
    expect(foreign.body.code).toBe("order_not_rateable");
  });

  it("un rechazo baja nivel pero no reputación", async () => {
    const delivered = await newOrder();
    await deliverOrder(delivered);
    await http
      .post(`/api/orders/${delivered.id}/rating`)
      .set(bearer(customer.token))
      .send({ rating: 5 });

    const rejected = await newOrder();
    await http.post(`/api/driver/orders/${rejected.id}/accept`).set(bearer(driver.token));
    await http.post(`/api/driver/orders/${rejected.id}/release`).set(bearer(driver.token));

    const profile = await driverProfile();
    expect(profile.body.level).toBe(0);
    expect(profile.body.level_points).toBe(10);
    expect(profile.body.rating_average).toBe(5);
    expect(profile.body.rating_count).toBe(1);
  });

  it("una devolución fallida baja nivel y resta 0.5 al promedio", async () => {
    const delivered = await newOrder();
    await deliverOrder(delivered);
    await http
      .post(`/api/orders/${delivered.id}/rating`)
      .set(bearer(customer.token))
      .send({ rating: 5 });

    const fraudOrder = await newOrder();
    await http.post(`/api/driver/orders/${fraudOrder.id}/accept`).set(bearer(driver.token));
    await http.post(`/api/driver/orders/${fraudOrder.id}/at-store`).set(bearer(driver.token));
    await http.post(`/api/driver/orders/${fraudOrder.id}/on-the-way`).set(bearer(driver.token));
    await http.post(`/api/driver/orders/${fraudOrder.id}/arrived`).set(bearer(driver.token));

    const reported = await request(app)
      .post(`/api/driver/orders/${fraudOrder.id}/report-fraud`)
      .set(bearer(driver.token))
      .field("reason", "El cliente no quiso recibir el pedido")
      .attach("evidence", PNG, { filename: "evidencia.png", contentType: "image/png" });
    expect(reported.status).toBe(200);

    await pool.query(
      "UPDATE fraud_reports SET created_at = now() - interval '4 days' WHERE id = $1",
      [reported.body.report.id]
    );
    await http.get("/api/driver/fraud-reports").set(bearer(driver.token));

    const profile = await driverProfile();
    expect(profile.body.level).toBe(0);
    expect(profile.body.level_points).toBe(0);
    expect(profile.body.rating_average).toBe(4.5);
    expect(profile.body.rating_count).toBe(1);
  });
});
