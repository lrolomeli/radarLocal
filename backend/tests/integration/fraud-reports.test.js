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
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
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
  customer = await registerUser(app, { phone: "3337770001", first: "Cliente" });
  driver = await registerUser(app, { phone: "3337770002", first: "Repa" });
  business = await createBusiness(pool, { maxKm: 20 });
  product = await createProduct(pool, business.id, { price: 5, stock: 10 });
  address = await createAddress(pool, customer.uid);
  await createDriver(pool, driver.uid);
});

const newOrder = async (quantity = 2) => {
  const res = await http
    .post("/api/orders", {
      business_id: business.id,
      address_id: address.id,
      items: [{ product_id: product.id, quantity }],
      current_latitude: address.latitude,
      current_longitude: address.longitude,
    })
    .set(bearer(customer.token));
  return res.body;
};

const advanceToArrived = async (order) => {
  await http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(driver.token));
  await http.post(`/api/driver/orders/${order.id}/at-store`).set(bearer(driver.token));
  await http.post(`/api/driver/orders/${order.id}/on-the-way`).set(bearer(driver.token));
  await http.post(`/api/driver/orders/${order.id}/arrived`).set(bearer(driver.token));
};

const reportFraud = (order, { reason = "El cliente no quiso recibir el pedido", files = 1 } = {}) => {
  let req = request(app)
    .post(`/api/driver/orders/${order.id}/report-fraud`)
    .set(bearer(driver.token))
    .field("reason", reason);
  for (let i = 0; i < files; i++) {
    req = req.attach("evidence", PNG, { filename: `evidencia-${i}.png`, contentType: "image/png" });
  }
  return req;
};

const completeReturn = (reportId, code) =>
  http.post(`/api/driver/fraud-reports/${reportId}/complete`).set(bearer(driver.token)).send({ code });

const meReputation = async () => {
  const res = await http.get("/api/me").set(bearer(customer.token));
  return res.body.reputation;
};

describe("reporte de fraude y devoluciones", () => {
  it("solo el repartidor asignado puede reportar", async () => {
    const order = await newOrder();
    const other = await registerUser(app, { phone: "3337770003", first: "Otro" });
    await createDriver(pool, other.uid);

    const res = await request(app)
      .post(`/api/driver/orders/${order.id}/report-fraud`)
      .set(bearer(other.token))
      .field("reason", "Intento de fraude")
      .attach("evidence", PNG, { filename: "e.png", contentType: "image/png" });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("not_your_delivery");
  });

  it("solo se puede reportar cuando el pedido está en el domicilio (arrived)", async () => {
    const order = await newOrder();
    await http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(driver.token));

    const res = await reportFraud(order);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("invalid_status");
  });

  it("exige descripción y al menos una imagen", async () => {
    const order = await newOrder();
    await advanceToArrived(order);

    const noImage = await reportFraud(order, { files: 0 });
    expect(noImage.status).toBe(400);

    const noReason = await reportFraud(order, { reason: "", files: 1 });
    expect(noReason.status).toBe(400);
  });

  it("reporta fraude: pedido unfulfilled, stock sin restaurar y sin sanción todavía", async () => {
    const order = await newOrder(2);
    await advanceToArrived(order);
    const { rows: stockBefore } = await pool.query("SELECT stock FROM products WHERE id = $1", [product.id]);
    expect(Number(stockBefore[0].stock)).toBe(8);

    const res = await reportFraud(order);
    expect(res.status).toBe(200);
    expect(res.body.report.status).toBe("pending_return");
    expect(res.body.report.evidence_urls.length).toBe(1);
    expect(res.body.order.status).toBe("unfulfilled");

    const { rows: stockAfter } = await pool.query("SELECT stock FROM products WHERE id = $1", [product.id]);
    expect(Number(stockAfter[0].stock)).toBe(8);

    const rep = await meReputation();
    expect(rep.negative_points).toBe(0);
    expect(rep.suspended).toBe(false);
  });

  it("al completar la devolución sanciona al cliente y paga al repartidor", async () => {
    const order = await newOrder(2);
    await advanceToArrived(order);
    const reported = await reportFraud(order);
    const reportId = reported.body.report.id;

    const bad = await completeReturn(reportId, "000000");
    expect(bad.status).toBe(400);

    const ok = await completeReturn(reportId, order.delivery_code);
    expect(ok.status).toBe(200);
    expect(ok.body.report.status).toBe("completed");
    expect(ok.body.report.driver_payout).toBeGreaterThan(0);

    const rep = await meReputation();
    expect(rep.negative_points).toBe(1);
    expect(rep.suspended).toBe(true);
    expect(rep.suspended_permanent).toBe(false);

    const profile = await http.get("/api/driver/me").set(bearer(driver.token));
    expect(profile.body.reputation_points).toBe(1);
  });

  it("el segundo punto negativo deja la suspensión permanente", async () => {
    const first = await newOrder(2);
    const second = await newOrder(2);

    await advanceToArrived(first);
    const r1 = await reportFraud(first);
    await completeReturn(r1.body.report.id, first.delivery_code);

    await advanceToArrived(second);
    const r2 = await reportFraud(second);
    await completeReturn(r2.body.report.id, second.delivery_code);

    const rep = await meReputation();
    expect(rep.negative_points).toBe(2);
    expect(rep.suspended).toBe(true);
    expect(rep.suspended_permanent).toBe(true);
  });

  it("permite login y /me al suspendido pero bloquea crear pedidos", async () => {
    const order = await newOrder(2);
    await advanceToArrived(order);
    const reported = await reportFraud(order);
    await completeReturn(reported.body.report.id, order.delivery_code);

    const login = await http
      .post("/api/auth/login")
      .send({ identifier: customer.email, password: customer.password });
    expect(login.status).toBe(200);

    const me = await http.get("/api/me").set(bearer(customer.token));
    expect(me.status).toBe(200);

    const mine = await http.get("/api/orders/mine").set(bearer(customer.token));
    expect(mine.status).toBe(200);

    const blocked = await http
      .post("/api/orders", {
        business_id: business.id,
        address_id: address.id,
        items: [{ product_id: product.id, quantity: 1 }],
        current_latitude: address.latitude,
        current_longitude: address.longitude,
      })
      .set(bearer(customer.token));
    expect(blocked.status).toBe(403);
    expect(blocked.body.error).toBe("suspended");
  });
});
