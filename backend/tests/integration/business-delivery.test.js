import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  api,
  bearer,
  createAddress,
  createBusiness,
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

const setMode = (mode, overrides = {}) =>
  pool.query(
    `UPDATE businesses
     SET fulfillment_mode = $2,
         delivery_fee = $3,
         delivery_min_order = $4,
         pickup_enabled = $5,
         delivery_enabled = $6
     WHERE id = $1`,
    [
      business.id,
      mode,
      overrides.deliveryFee ?? 0,
      overrides.minOrder ?? 0,
      overrides.pickupEnabled ?? (mode !== "delivery" && mode !== "menu_only"),
      overrides.deliveryEnabled ?? (mode === "delivery" || mode === "both"),
    ]
  );

const orderPayload = (overrides = {}) => ({
  business_id: business.id,
  address_id: address.id,
  items: [{ product_id: product.id, quantity: 1 }],
  ...overrides,
});

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  customer = await registerUser(app, { phone: "3360000001", first: "Cliente" });
  business = await createBusiness(pool, { name: "Tienda con entrega" });
  product = await createProduct(pool, business.id, { price: 5 });
  address = await createAddress(pool, customer.uid);
});

describe("pedidos con entrega propia del negocio", () => {
  it("cobra el envío del negocio y no asigna repartidor", async () => {
    await setMode("delivery", { deliveryFee: 20 });

    const quote = await http
      .post("/api/orders/quote", orderPayload({ fulfillment_channel: "delivery" }))
      .set(bearer(customer.token));

    expect(quote.status).toBe(200);
    expect(quote.body.fulfillment_channel).toBe("delivery");
    expect(quote.body.delivery_fee).toBe(20);
    expect(quote.body.service_amount).toBe(20);
    expect(quote.body.total).toBe(25);
    expect(quote.body.driver_id).toBeNull();
    expect(quote.body.auto_assign).toBe(false);
    expect(quote.body.fulfiller_type).toBe("business");

    const created = await http
      .post("/api/orders", orderPayload({ fulfillment_channel: "delivery" }))
      .set(bearer(customer.token));

    expect(created.status).toBe(201);
    expect(created.body.fulfillment_channel).toBe("delivery");
    expect(created.body.delivery_fee).toBe(20);
    expect(created.body.driver_id).toBeNull();
  });

  it("respeta el pedido mínimo para domicilio", async () => {
    await setMode("delivery", { deliveryFee: 20, minOrder: 50 });

    const res = await http
      .post("/api/orders/quote", orderPayload({ fulfillment_channel: "delivery" }))
      .set(bearer(customer.token));

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("delivery_min_order");
  });

  it("bloquea pickup cuando el negocio es solo delivery", async () => {
    await setMode("delivery", { deliveryFee: 20 });

    const res = await http
      .post("/api/orders/quote", orderPayload({ fulfillment_channel: "pickup" }))
      .set(bearer(customer.token));

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("pickup_disabled");
  });

  it("bloquea delivery cuando el negocio es solo pickup", async () => {
    await setMode("pickup");

    const res = await http
      .post("/api/orders/quote", orderPayload({ fulfillment_channel: "delivery" }))
      .set(bearer(customer.token));

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("delivery_disabled");
  });

  it("permite pickup y delivery cuando el negocio ofrece ambos", async () => {
    await setMode("both", { deliveryFee: 15 });

    const pickup = await http
      .post("/api/orders/quote", orderPayload({ fulfillment_channel: "pickup" }))
      .set(bearer(customer.token));
    expect(pickup.status).toBe(200);
    expect(pickup.body.delivery_fee).toBe(0);
    expect(pickup.body.total).toBe(5);

    const delivery = await http
      .post("/api/orders/quote", orderPayload({ fulfillment_channel: "delivery" }))
      .set(bearer(customer.token));
    expect(delivery.status).toBe(200);
    expect(delivery.body.delivery_fee).toBe(15);
    expect(delivery.body.total).toBe(20);
  });

  it("bloquea pedidos cuando el negocio es solo menú", async () => {
    await setMode("menu_only");

    const res = await http
      .post("/api/orders/quote", orderPayload({ fulfillment_channel: "pickup" }))
      .set(bearer(customer.token));

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("orders_disabled");
  });

  it("permite al negocio avanzar un pedido de entrega: aceptado → en camino → entregado", async () => {
    await setMode("delivery", { deliveryFee: 20 });
    await makeSuperAdmin(pool, customer.uid);

    const created = await http
      .post("/api/orders", orderPayload({ fulfillment_channel: "delivery" }))
      .set(bearer(customer.token));
    expect(created.status).toBe(201);

    const path = `/api/admin/businesses/${business.id}/orders/${created.body.id}/status`;
    const accepted = await http.post(path, { status: "accepted" }).set(bearer(customer.token));
    expect(accepted.status).toBe(200);
    expect(accepted.body.status).toBe("accepted");

    const onTheWay = await http
      .post(path, { status: "out_for_delivery" })
      .set(bearer(customer.token));
    expect(onTheWay.status).toBe(200);
    expect(onTheWay.body.status).toBe("out_for_delivery");

    const delivered = await http.post(path, { status: "delivered" }).set(bearer(customer.token));
    expect(delivered.status).toBe(200);
    expect(delivered.body.status).toBe("delivered");
  });

  it("permite al negocio avanzar un pedido pickup: aceptado → listo → entregado", async () => {
    await setMode("pickup");
    await makeSuperAdmin(pool, customer.uid);

    const created = await http
      .post("/api/orders", orderPayload({ fulfillment_channel: "pickup" }))
      .set(bearer(customer.token));
    expect(created.status).toBe(201);

    const path = `/api/admin/businesses/${business.id}/orders/${created.body.id}/status`;
    const accepted = await http.post(path, { status: "accepted" }).set(bearer(customer.token));
    expect(accepted.status).toBe(200);

    const ready = await http.post(path, { status: "ready" }).set(bearer(customer.token));
    expect(ready.status).toBe(200);
    expect(ready.body.status).toBe("ready");

    const delivered = await http.post(path, { status: "delivered" }).set(bearer(customer.token));
    expect(delivered.status).toBe(200);
    expect(delivered.body.status).toBe("delivered");
  });
});
