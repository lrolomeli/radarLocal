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

const superAdminToken = async () => {
  const admin = await registerUser(app, { phone: "3333330099", first: "Super" });
  await makeSuperAdmin(pool, admin.uid);
  return admin.token;
};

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

const newOrderFor = async (businessId, productId) => {
  const res = await http
    .post("/api/orders", {
      business_id: businessId,
      address_id: address.id,
      items: [{ product_id: productId, quantity: 1 }],
    })
    .set(bearer(customer.token));
  return res.body;
};

beforeEach(async () => {
  await resetData(pool);
  customer = await registerUser(app, { phone: "3333330001", first: "Cliente" });
  business = await createBusiness(pool);
  product = await createProduct(pool, business.id, { price: 5 });
  address = await createAddress(pool, customer.uid);
});

describe("repartidores", () => {
  it("solo el primero en aceptar gana (aceptación atómica)", async () => {
    const order = await newOrder();
    const driverA = await registerUser(app, { phone: "3333330002", first: "Repa" });
    const driverB = await registerUser(app, { phone: "3333330003", first: "Repb" });
    await createDriver(pool, driverA.uid);
    await createDriver(pool, driverB.uid);

    const [resA, resB] = await Promise.all([
      http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(driverA.token)),
      http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(driverB.token)),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([200, 409]);

    const winner = resA.status === 200 ? resA : resB;
    const loser = resA.status === 200 ? resB : resA;
    expect(winner.body.status).toBe("accepted");
    expect(loser.body.code).toBe("order_already_taken");

    const { rows } = await pool.query("SELECT driver_id, status FROM orders WHERE id = $1", [order.id]);
    expect(rows[0].status).toBe("accepted");
    expect([driverA.uid, driverB.uid]).toContain(rows[0].driver_id);
  });

  it("no permite aceptar sin estar activo ni sin zona", async () => {
    const order = await newOrder();
    const inactive = await registerUser(app, { phone: "3333330004", first: "Inactivo" });
    await createDriver(pool, inactive.uid, { active: false });

    const noDriver = await registerUser(app, { phone: "3333330005", first: "SinRol" });

    const noBase = await registerUser(app, { phone: "3333330006", first: "SinBase" });
    await pool.query(
      "INSERT INTO drivers (user_id, active, is_available) VALUES ($1, true, true)",
      [noBase.uid]
    );

    expect(
      (await http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(noDriver.token))).status
    ).toBe(403);
    expect(
      (await http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(inactive.token))).status
    ).toBe(403);

    const withoutBase = await http
      .post(`/api/driver/orders/${order.id}/accept`)
      .set(bearer(noBase.token));
    expect(withoutBase.status).toBe(400);
    expect(withoutBase.body.code).toBe("driver_without_base");
  });

  it("rechaza aceptar pedidos fuera de la zona del repartidor", async () => {
    const order = await newOrder();
    const far = await registerUser(app, { phone: "3333330007", first: "Lejos" });
    await createDriver(pool, far.uid, { lat: 20.75, lng: -103.4 });

    const res = await http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(far.token));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("out_of_zone");
  });

  it("solo lista disponibles del área y sin datos del cliente", async () => {
    const order = await newOrder();
    const near = await registerUser(app, { phone: "3333330008", first: "Cerca" });
    const far = await registerUser(app, { phone: "3333330009", first: "Lejos" });
    await createDriver(pool, near.uid);
    await createDriver(pool, far.uid, { lat: 20.75, lng: -103.4 });
    await pool.query(
      "UPDATE drivers SET reputation_points = 11, reputation_level = 11 WHERE user_id = ANY($1)",
      [[near.uid, far.uid]]
    );

    const nearList = await http.get("/api/driver/orders/available").set(bearer(near.token));
    expect(nearList.status).toBe(200);
    expect(nearList.body).toHaveLength(1);
    expect(nearList.body[0].order_number).toBe(order.order_number);
    expect(nearList.body[0]).not.toHaveProperty("street");
    expect(nearList.body[0]).not.toHaveProperty("latitude");
    expect(nearList.body[0]).not.toHaveProperty("items");
    expect(nearList.body[0]).not.toHaveProperty("client_phone");
    expect(nearList.body[0].client_reputation).toEqual({ level: 0, stars: 0 });
    expect(nearList.body[0].earnings).toBeGreaterThan(0);
    expect(nearList.body[0].earnings).toBe(nearList.body[0].earnings_breakdown.delivery_fee);
    expect(nearList.body[0].business_address.street).toBe("Av. Hidalgo");
    expect(nearList.body[0].distance_to_store_km).toBeCloseTo(0.74, 2);
    expect(nearList.body[0].distance_to_customer_km).toBeCloseTo(0.81, 2);

    const farList = await http.get("/api/driver/orders/available").set(bearer(far.token));
    expect(farList.body).toHaveLength(0);

    await pool.query("UPDATE drivers SET is_available = false WHERE user_id = $1", [near.uid]);
    const offline = await http.get("/api/driver/orders/available").set(bearer(near.token));
    expect(offline.body).toHaveLength(0);

    const denied = await http
      .post(`/api/driver/orders/${order.id}/accept`)
      .set(bearer(near.token));
    expect(denied.status).toBe(403);
    expect(denied.body.code).toBe("driver_unavailable");
  });

  it("al aceptar expone la dirección y permite renunciar (re-notificando)", async () => {
    const order = await newOrder();
    const driver = await registerUser(app, { phone: "3333330010", first: "Repa" });
    await createDriver(pool, driver.uid);
    await pool.query("UPDATE drivers SET reputation_points = 11, reputation_level = 11 WHERE user_id = $1", [driver.uid]);

    const accepted = await http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(driver.token));
    expect(accepted.status).toBe(200);
    expect(accepted.body.street).toBe("Calle Falsa");
    expect(accepted.body.latitude).toBeTruthy();

    const active = await http.get("/api/driver/orders/active").set(bearer(driver.token));
    expect(active.body).toHaveLength(1);
    expect(active.body[0].earnings).toBeGreaterThan(0);
    expect(active.body[0].earnings_breakdown.delivery_fee).toBeGreaterThan(0);

    const released = await http.post(`/api/driver/orders/${order.id}/release`).set(bearer(driver.token));
    expect(released.status).toBe(200);
    expect(released.body.status).toBe("pending");
    expect(released.body.driver_id).toBeNull();

    const afterRelease = await http.get("/api/driver/orders/available").set(bearer(driver.token));
    expect(afterRelease.body).toHaveLength(1);

    const releaseAgain = await http.post(`/api/driver/orders/${order.id}/release`).set(bearer(driver.token));
    expect(releaseAgain.status).toBe(409);
    expect(releaseAgain.body.code).toBe("not_your_delivery");
  });

  it("recorre los estados y entrega solo con el código correcto", async () => {
    const order = await newOrder();
    const driver = await registerUser(app, { phone: "3333330011", first: "Repa" });
    const other = await registerUser(app, { phone: "3333330012", first: "Otro" });
    await createDriver(pool, driver.uid);
    await createDriver(pool, other.uid);

    await http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(driver.token));

    const wrongDriver = await http
      .post(`/api/driver/orders/${order.id}/at-store`)
      .set(bearer(other.token));
    expect(wrongDriver.status).toBe(403);

    const skipped = await http
      .post(`/api/driver/orders/${order.id}/arrived`)
      .set(bearer(driver.token));
    expect(skipped.status).toBe(409);

    const atStore = await http
      .post(`/api/driver/orders/${order.id}/at-store`)
      .set(bearer(driver.token));
    expect(atStore.body.status).toBe("at_store");

    const onTheWay = await http
      .post(`/api/driver/orders/${order.id}/on-the-way`)
      .set(bearer(driver.token));
    expect(onTheWay.body.status).toBe("on_the_way");

    const arrived = await http
      .post(`/api/driver/orders/${order.id}/arrived`)
      .set(bearer(driver.token));
    expect(arrived.body.status).toBe("arrived");

    const wrongCode = await http
      .post(`/api/driver/orders/${order.id}/delivered`)
      .set(bearer(driver.token))
      .send({ code: "000000" });
    expect(wrongCode.status).toBe(400);
    expect(wrongCode.body.code).toBe("invalid_delivery_code");

    const delivered = await http
      .post(`/api/driver/orders/${order.id}/delivered`)
      .set(bearer(driver.token))
      .send({ code: order.delivery_code });
    expect(delivered.status).toBe(200);
    expect(delivered.body.status).toBe("delivered");
    expect(delivered.body.delivered_at).toBeTruthy();

    const history = await http.get("/api/driver/orders/history").set(bearer(driver.token));
    expect(history.body).toHaveLength(1);
    expect(Object.keys(history.body[0]).sort()).toEqual(["delivered_at", "order_number"]);
    expect(history.body[0].order_number).toBe(order.order_number);

    const otherHistory = await http.get("/api/driver/orders/history").set(bearer(other.token));
    expect(otherHistory.body).toHaveLength(0);
  });

  it("acredita 1 punto/nivel al repartidor al entregar", async () => {
    const order = await newOrder();
    const driver = await registerUser(app, { phone: "3333330021", first: "Repa" });
    await createDriver(pool, driver.uid);
    const senior = await registerUser(app, { phone: "3333330026", first: "Senior" });
    await createDriver(pool, senior.uid);
    await pool.query("UPDATE drivers SET reputation_points = 11, reputation_level = 11 WHERE user_id = $1", [senior.uid]);

    const before = await http.get("/api/driver/me").set(bearer(driver.token));
    expect(before.body.reputation_points).toBe(0);
    expect(before.body.reputation_level).toBe(0);
    expect(before.body.max_earnings).toBe(20);

    await http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(driver.token));
    await http.post(`/api/driver/orders/${order.id}/at-store`).set(bearer(driver.token));
    await http.post(`/api/driver/orders/${order.id}/on-the-way`).set(bearer(driver.token));
    await http.post(`/api/driver/orders/${order.id}/arrived`).set(bearer(driver.token));
    await http
      .post(`/api/driver/orders/${order.id}/delivered`)
      .set(bearer(driver.token))
      .send({ code: order.delivery_code });

    const after = await http.get("/api/driver/me").set(bearer(driver.token));
    expect(after.body.reputation_points).toBe(1);
    expect(after.body.reputation_level).toBe(1);
    expect(after.body.max_earnings).toBe(30);
  });

  it("resta 1 punto al rechazar y bloquea en nivel 0", async () => {
    const order = await newOrder();
    const driver = await registerUser(app, { phone: "3333330022", first: "Repa" });
    await createDriver(pool, driver.uid);
    await pool.query("UPDATE drivers SET reputation_points = 5, reputation_level = 5 WHERE user_id = $1", [driver.uid]);

    await http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(driver.token));

    const rejected = await http.post(`/api/driver/orders/${order.id}/release`).set(bearer(driver.token));
    expect(rejected.status).toBe(200);
    expect(rejected.body.status).toBe("pending");
    expect(rejected.body.driver_id).toBeNull();

    const after = await http.get("/api/driver/me").set(bearer(driver.token));
    expect(after.body.reputation_points).toBe(4);
    expect(after.body.reputation_level).toBe(4);
    expect(after.body.blocked).toBe(false);

    const { rows } = await pool.query(
      "SELECT channel, event, recipient_role FROM notifications WHERE event = 'driver_blocked'"
    );
    expect(rows).toHaveLength(0);
  });

  it("bloquea 2 días y notifica por correo al rechazar en nivel 0", async () => {
    const order = await newOrder();
    const driver = await registerUser(app, { phone: "3333330023", first: "Repa" });
    await createDriver(pool, driver.uid);

    await http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(driver.token));
    const rejected = await http.post(`/api/driver/orders/${order.id}/release`).set(bearer(driver.token));
    expect(rejected.status).toBe(200);

    const after = await http.get("/api/driver/me").set(bearer(driver.token));
    expect(after.body.reputation_points).toBe(0);
    expect(after.body.reputation_level).toBe(0);
    expect(after.body.blocked).toBe(true);
    expect(after.body.blocked_until).toBeTruthy();

    const { rows } = await pool.query(
      "SELECT channel, event, recipient_role FROM notifications WHERE event = 'driver_blocked'"
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].channel).toBe("email");
    expect(rows[0].recipient_role).toBe("driver");

    const blockedOrder = await newOrder();
    const denied = await http.post(`/api/driver/orders/${blockedOrder.id}/accept`).set(bearer(driver.token));
    expect(denied.status).toBe(403);
    expect(denied.body.code).toBe("driver_blocked");

    const avail = await http.get("/api/driver/orders/available").set(bearer(driver.token));
    expect(avail.body).toHaveLength(0);
  });

  it("filtra órdenes que superan la ganancia máxima del nivel cuando hay repartidores de mayor nivel en la zona", async () => {
    const order = await newOrder();
    const driver = await registerUser(app, { phone: "3333330024", first: "Repa" });
    await createDriver(pool, driver.uid);

    const uncapped = await http.get("/api/driver/orders/available").set(bearer(driver.token));
    expect(uncapped.body).toHaveLength(1);
    expect(uncapped.body[0].earnings).toBeGreaterThan(20);

    const senior = await registerUser(app, { phone: "3333330028", first: "Senior" });
    await createDriver(pool, senior.uid);
    await pool.query("UPDATE drivers SET reputation_points = 11, reputation_level = 11 WHERE user_id = $1", [senior.uid]);

    const capped = await http.get("/api/driver/orders/available").set(bearer(driver.token));
    expect(capped.body).toHaveLength(0);

    await pool.query("UPDATE drivers SET is_available = false WHERE user_id = $1", [senior.uid]);
    const reopened = await http.get("/api/driver/orders/available").set(bearer(driver.token));
    expect(reopened.body).toHaveLength(1);
  });

  it("relaja el tope si el repartidor de mayor nivel está fuera de la zona del pedido", async () => {
    const order = await newOrder();
    const driver = await registerUser(app, { phone: "3333330029", first: "Repa" });
    await createDriver(pool, driver.uid);

    const senior = await registerUser(app, { phone: "3333330032", first: "Senior" });
    await createDriver(pool, senior.uid, { lat: 20.75, lng: -103.4 });
    await pool.query("UPDATE drivers SET reputation_points = 11, reputation_level = 11 WHERE user_id = $1", [senior.uid]);

    const list = await http.get("/api/driver/orders/available").set(bearer(driver.token));
    expect(list.body).toHaveLength(1);
    expect(list.body[0].earnings).toBeGreaterThan(20);
  });

  it("expone el desglose de ganancia (envío + comisión)", async () => {
    await http.put("/api/_super/settings", { commission_rate: 5 }).set(bearer(await superAdminToken()));

    const order = await newOrder();
    const driver = await registerUser(app, { phone: "3333330025", first: "Repa" });
    await createDriver(pool, driver.uid);
    await pool.query("UPDATE drivers SET reputation_points = 11, reputation_level = 11 WHERE user_id = $1", [driver.uid]);

    const list = await http.get("/api/driver/orders/available").set(bearer(driver.token));
    expect(list.body).toHaveLength(1);
    const summary = list.body[0];
    expect(summary.earnings_breakdown.delivery_fee).toBeGreaterThan(0);
    expect(summary.earnings_breakdown.commission).toBeGreaterThan(0);
    expect(summary.earnings).toBe(
      Math.round((summary.earnings_breakdown.delivery_fee + summary.earnings_breakdown.commission) * 100) / 100
    );
  });

  it("permite agrupar varios pedidos del mismo negocio hasta el tope", async () => {
    const first = await newOrder();
    const second = await newOrder();
    const third = await newOrder();
    const fourth = await newOrder();
    const driver = await registerUser(app, { phone: "3333330020", first: "Repa" });
    await createDriver(pool, driver.uid);

    const acceptedFirst = await http
      .post(`/api/driver/orders/${first.id}/accept`)
      .set(bearer(driver.token));
    expect(acceptedFirst.status).toBe(200);

    const acceptedSecond = await http
      .post(`/api/driver/orders/${second.id}/accept`)
      .set(bearer(driver.token));
    expect(acceptedSecond.status).toBe(200);

    const acceptedThird = await http
      .post(`/api/driver/orders/${third.id}/accept`)
      .set(bearer(driver.token));
    expect(acceptedThird.status).toBe(200);

    const over = await http
      .post(`/api/driver/orders/${fourth.id}/accept`)
      .set(bearer(driver.token));
    expect(over.status).toBe(409);
    expect(over.body.code).toBe("driver_max_active_orders");

    const active = await http.get("/api/driver/orders/active").set(bearer(driver.token));
    expect(active.body).toHaveLength(3);

    const me = await http.get("/api/driver/me").set(bearer(driver.token));
    expect(me.body.max_active_orders).toBe(3);
    expect(me.body.active_orders_count).toBe(3);
  });

  it("no permite aceptar pedidos de otro negocio con un lote activo", async () => {
    const first = await newOrder();
    const otherBusiness = await createBusiness(pool, { name: "Otra Tienda" });
    const otherProduct = await createProduct(pool, otherBusiness.id, { price: 5 });
    const second = await newOrderFor(otherBusiness.id, otherProduct.id);

    const driver = await registerUser(app, { phone: "3333330033", first: "Repa" });
    await createDriver(pool, driver.uid);

    await http.post(`/api/driver/orders/${first.id}/accept`).set(bearer(driver.token));

    const blocked = await http
      .post(`/api/driver/orders/${second.id}/accept`)
      .set(bearer(driver.token));
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe("driver_other_business");
  });

  it("avanza en bloque la recolección de los pedidos del mismo negocio", async () => {
    const first = await newOrder();
    const second = await newOrder();
    const driver = await registerUser(app, { phone: "3333330034", first: "Repa" });
    await createDriver(pool, driver.uid);

    await http.post(`/api/driver/orders/${first.id}/accept`).set(bearer(driver.token));
    await http.post(`/api/driver/orders/${second.id}/accept`).set(bearer(driver.token));

    const batch = await http
      .post("/api/driver/orders/at-store-batch")
      .set(bearer(driver.token))
      .send({ business_id: business.id });
    expect(batch.status).toBe(200);
    expect(batch.body).toHaveLength(2);
    expect(batch.body.every((order) => order.status === "at_store")).toBe(true);

    const active = await http.get("/api/driver/orders/active").set(bearer(driver.token));
    expect(active.body.every((order) => order.status === "at_store")).toBe(true);
  });

  it("libera y penaliza un pedido activo sin avance", async () => {
    const order = await newOrder();
    const driver = await registerUser(app, { phone: "3333330035", first: "Repa" });
    await createDriver(pool, driver.uid);
    await pool.query("UPDATE drivers SET reputation_points = 5, reputation_level = 5 WHERE user_id = $1", [driver.uid]);

    await http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(driver.token));
    await pool.query("UPDATE orders SET updated_at = now() - interval '31 minutes' WHERE id = $1", [order.id]);

    const active = await http.get("/api/driver/orders/active").set(bearer(driver.token));
    expect(active.body).toHaveLength(0);

    const { rows } = await pool.query("SELECT status, driver_id FROM orders WHERE id = $1", [order.id]);
    expect(rows[0].status).toBe("pending");
    expect(rows[0].driver_id).toBeNull();

    const me = await http.get("/api/driver/me").set(bearer(driver.token));
    expect(me.body.reputation_points).toBe(4);

    const { rows: notifications } = await pool.query(
      "SELECT channel FROM notifications WHERE event = 'driver_order_expired'"
    );
    expect(notifications).toHaveLength(1);
    expect(notifications[0].channel).toBe("email");
  });

  it("no expira un pedido que ya está en el domicilio", async () => {
    const order = await newOrder();
    const driver = await registerUser(app, { phone: "3333330036", first: "Repa" });
    await createDriver(pool, driver.uid);

    await http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(driver.token));
    await http.post(`/api/driver/orders/${order.id}/at-store`).set(bearer(driver.token));
    await http.post(`/api/driver/orders/${order.id}/on-the-way`).set(bearer(driver.token));
    await http.post(`/api/driver/orders/${order.id}/arrived`).set(bearer(driver.token));
    await pool.query("UPDATE orders SET updated_at = now() - interval '120 minutes' WHERE id = $1", [order.id]);

    const active = await http.get("/api/driver/orders/active").set(bearer(driver.token));
    expect(active.body).toHaveLength(1);
    expect(active.body[0].earnings).toBeGreaterThan(0);
    expect(active.body[0].earnings_breakdown.delivery_fee).toBeGreaterThan(0);
    expect(active.body[0].status).toBe("arrived");
  });

  it("acredita reputación al cliente al entregar", async () => {
    const order = await newOrder();
    const driver = await registerUser(app, { phone: "3333330014", first: "Repa" });
    await createDriver(pool, driver.uid);

    await http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(driver.token));
    await http.post(`/api/driver/orders/${order.id}/at-store`).set(bearer(driver.token));
    await http.post(`/api/driver/orders/${order.id}/on-the-way`).set(bearer(driver.token));
    await http.post(`/api/driver/orders/${order.id}/arrived`).set(bearer(driver.token));
    await http
      .post(`/api/driver/orders/${order.id}/delivered`)
      .set(bearer(driver.token))
      .send({ code: order.delivery_code });

    const me = await http.get("/api/me").set(bearer(customer.token));
    expect(me.body.reputation.points).toBe(order.subtotal);
    expect(me.body.reputation.level).toBe(0);
    expect(me.body.reputation.limit).toBe(125);
  });

  it("permite al super admin aceptar y entregar (sin zona)", async () => {
    const order = await newOrder();
    const superAdmin = await registerUser(app, { phone: "3333330013", first: "Super" });
    await pool.query("UPDATE users SET is_super_admin = true WHERE uid = $1", [superAdmin.uid]);

    const accepted = await http
      .post(`/api/_super/orders/${order.id}/accept`)
      .set(bearer(superAdmin.token));
    expect(accepted.status).toBe(200);
    expect(accepted.body.driver_id).toBe(superAdmin.uid);

    await http.post(`/api/driver/orders/${order.id}/at-store`).set(bearer(superAdmin.token));
    await http.post(`/api/driver/orders/${order.id}/on-the-way`).set(bearer(superAdmin.token));
    await http.post(`/api/driver/orders/${order.id}/arrived`).set(bearer(superAdmin.token));

    const delivered = await http
      .post(`/api/_super/orders/${order.id}/delivered`)
      .set(bearer(superAdmin.token));
    expect(delivered.body.status).toBe("delivered");
  });

  it("no notifica al pool de repartidores si el cliente no eligió a nadie", async () => {
    const driver = await registerUser(app, { phone: "3333330030", first: "Repa" });
    await createDriver(pool, driver.uid);

    const order = await newOrder();

    const { rows } = await pool.query(
      "SELECT id FROM notifications WHERE order_id = $1 AND event = 'order_available'",
      [order.id]
    );
    expect(rows).toHaveLength(0);
  });

  it("solo notifica al repartidor elegido por el cliente", async () => {
    const chosen = await registerUser(app, { phone: "3333330031", first: "Elegido" });
    const other = await registerUser(app, { phone: "3333330037", first: "Otro" });
    await createDriver(pool, chosen.uid);
    await createDriver(pool, other.uid);

    const res = await http
      .post("/api/orders", {
        business_id: business.id,
        address_id: address.id,
        driver_id: chosen.uid,
        items: [{ product_id: product.id, quantity: 1 }],
      })
      .set(bearer(customer.token));

    const { rows } = await pool.query(
      "SELECT recipient FROM notifications WHERE order_id = $1 AND event = 'order_available'",
      [res.body.id]
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].recipient).toBe(chosen.email);
  });
});
