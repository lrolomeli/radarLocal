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
let admin;
let driverUser;
let business;
let product;
let address;

const enableDirect = async (overrides = {}) => {
  const fields = {
    direct_sales_enabled: true,
    self_fulfillment_status: "approved",
    direct_delivery_mode: "fixed",
    direct_delivery_fixed_fee: 10,
    direct_delivery_block_meters: 100,
    direct_delivery_block_price: 2,
    direct_delivery_max_distance_km: null,
    ...overrides,
  };
  const keys = Object.keys(fields);
  const values = keys.map((key) => fields[key]);
  await pool.query(
    `UPDATE businesses SET ${keys.map((key, i) => `${key} = $${i + 1}`).join(", ")} WHERE id = $${keys.length + 1}`,
    [...values, business.id]
  );
};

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
  await pool.query(
    "INSERT INTO settings (key, value) VALUES ('platform_fee_rate','15') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value"
  );
  customer = await registerUser(app, { phone: "3355550001", first: "Cliente" });
  admin = await registerUser(app, { phone: "3355550002", first: "Admin" });
  driverUser = await registerUser(app, { phone: "3355550003", first: "Driver" });
  business = await createBusiness(pool);
  product = await createProduct(pool, business.id, { price: 5 });
  address = await createAddress(pool, customer.uid);
  await pool.query(
    "INSERT INTO business_members (user_id, business_id, role) VALUES ($1, $2, 'admin')",
    [admin.uid, business.id]
  );
  await createDriver(pool, driverUser.uid);
});

describe("canal de venta directa por tienda", () => {
  it("cotiza Aytencargo con la comisión global y el envío global", async () => {
    const res = await http
      .post("/api/orders/quote", orderPayload())
      .set(bearer(customer.token));

    expect(res.status).toBe(200);
    expect(res.body.fulfillment_channel).toBe("aytencargo");
    expect(res.body.commission_rate).toBe(15);
    expect(res.body.commission_amount).toBe(1);
    expect(res.body.delivery_fee).toBe(0);
  });

  it("cotiza la tienda sin comisión al cliente y con envío fijo", async () => {
    await enableDirect();

    const res = await http
      .post("/api/orders/quote", orderPayload({ fulfillment_channel: "store" }))
      .set(bearer(customer.token));

    expect(res.status).toBe(200);
    expect(res.body.fulfillment_channel).toBe("store");
    expect(res.body.commission_rate).toBe(15);
    expect(res.body.commission_amount).toBe(1);
    expect(res.body.platform_fee_amount).toBe(1);
    expect(res.body.delivery_fee).toBe(10);
    expect(res.body.business_commission_amount).toBe(0);
  });

  it("cotiza la tienda con envío por bloques propio", async () => {
    await enableDirect({ direct_delivery_mode: "blocks" });

    const res = await http
      .post("/api/orders/quote", orderPayload({ fulfillment_channel: "store" }))
      .set(bearer(customer.token));

    expect(res.status).toBe(200);
    expect(res.body.delivery_fee).toBe(18);
  });

  it("rechaza el canal tienda si el negocio no lo habilitó", async () => {
    const res = await http
      .post("/api/orders/quote", orderPayload({ fulfillment_channel: "store" }))
      .set(bearer(customer.token));

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("direct_sales_disabled");
  });

  it("deja Aytencargo sin límite y respeta el rango propio de la tienda", async () => {
    const far = await createAddress(pool, customer.uid, { lat: 20.75, lng: -103.4 });
    await enableDirect({ direct_delivery_max_distance_km: 0.1 });

    const aytencargo = await http
      .post("/api/orders/quote", orderPayload({ address_id: far.id }))
      .set(bearer(customer.token));
    expect(aytencargo.status).toBe(200);

    const store = await http
      .post("/api/orders/quote", orderPayload({ address_id: far.id, fulfillment_channel: "store" }))
      .set(bearer(customer.token));
    expect(store.status).toBe(403);
    expect(store.body.code).toBe("delivery_out_of_range");
  });

  it("permite venta directa sin límite cuando no configura rango", async () => {
    const far = await createAddress(pool, customer.uid, { lat: 20.75, lng: -103.4 });
    await enableDirect({ direct_delivery_max_distance_km: null });

    const store = await http
      .post("/api/orders/quote", orderPayload({ address_id: far.id, fulfillment_channel: "store" }))
      .set(bearer(customer.token));
    expect(store.status).toBe(200);
    expect(store.body.fulfillment_channel).toBe("store");
  });

  it("guarda canal y tasa en el pedido y no lo ofrece a repartidores", async () => {
    await enableDirect();

    const created = await http
      .post("/api/orders", orderPayload({ fulfillment_channel: "store" }))
      .set(bearer(customer.token));

    expect(created.status).toBe(201);
    expect(created.body.fulfillment_channel).toBe("store");
    expect(created.body.commission_rate).toBe(15);
    expect(created.body.platform_fee_amount).toBe(1);
    expect(created.body.business_commission_amount).toBe(0);
    expect(created.body.driver_id).toBeNull();

    const available = await http
      .get("/api/driver/orders/available")
      .set(bearer(driverUser.token));
    expect(available.status).toBe(200);
    expect(available.body.some((order) => order.id === created.body.id)).toBe(false);

    const accept = await http
      .post(`/api/driver/orders/${created.body.id}/accept`)
      .set(bearer(driverUser.token));
    expect(accept.status).toBe(403);
    expect(accept.body.code).toBe("order_not_deliverable_by_driver");
  });

  it("el admin de la tienda avanza y entrega un pedido de tienda", async () => {
    await enableDirect();
    const created = await http
      .post("/api/orders", orderPayload({ fulfillment_channel: "store" }))
      .set(bearer(customer.token));

    const accepted = await http
      .post(`/api/admin/businesses/${business.id}/orders/${created.body.id}/status`, {
        status: "accepted",
      })
      .set(bearer(admin.token));
    expect(accepted.status).toBe(200);
    expect(accepted.body.status).toBe("accepted");

    const onTheWay = await http
      .post(`/api/admin/businesses/${business.id}/orders/${created.body.id}/status`, {
        status: "on_the_way",
      })
      .set(bearer(admin.token));
    expect(onTheWay.status).toBe(200);
    expect(onTheWay.body.status).toBe("on_the_way");

    const delivered = await http
      .post(`/api/admin/businesses/${business.id}/orders/${created.body.id}/status`, {
        status: "delivered",
      })
      .set(bearer(admin.token));
    expect(delivered.status).toBe(200);
    expect(delivered.body.status).toBe("delivered");
    expect(delivered.body.delivered_at).not.toBeNull();
  });

  it("el admin no puede avanzar un pedido de Aytencargo", async () => {
    const created = await http
      .post("/api/orders", orderPayload())
      .set(bearer(customer.token));

    const res = await http
      .post(`/api/admin/businesses/${business.id}/orders/${created.body.id}/status`, {
        status: "accepted",
      })
      .set(bearer(admin.token));

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("order_not_managed_by_business");
  });

  it("mantiene la tasa histórica al cambiar los settings", async () => {
    const created = await http
      .post("/api/orders", orderPayload())
      .set(bearer(customer.token));
    expect(created.body.commission_rate).toBe(15);

    await pool.query(
      "INSERT INTO settings (key, value) VALUES ('platform_fee_rate','20') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value"
    );

    const fetched = await http
      .get(`/api/orders/${created.body.id}`)
      .set(bearer(customer.token));
    expect(fetched.status).toBe(200);
    expect(fetched.body.commission_rate).toBe(15);
  });

  it("permite pickup sin dirección ni repartidor y sin envío", async () => {
    await enableDirect({ pickup_enabled: true });

    const res = await http
      .post(
        "/api/orders/quote",
        orderPayload({ fulfillment_channel: "pickup", address_id: undefined })
      )
      .set(bearer(customer.token));

    expect(res.status).toBe(200);
    expect(res.body.fulfillment_channel).toBe("pickup");
    expect(res.body.address_id).toBeNull();
    expect(res.body.commission_amount).toBe(1);
    expect(res.body.platform_fee_amount).toBe(1);
    expect(res.body.delivery_fee).toBe(0);
    expect(res.body.business_commission_amount).toBe(0);
    expect(res.body.total).toBe(Number(res.body.subtotal) + 1);
  });

  it("crea pickup y lo gestiona el admin de la tienda hasta entregado", async () => {
    await enableDirect({ pickup_enabled: true });

    const created = await http
      .post(
        "/api/orders",
        orderPayload({ fulfillment_channel: "pickup", address_id: undefined })
      )
      .set(bearer(customer.token));
    expect(created.status).toBe(201);
    expect(created.body.fulfillment_channel).toBe("pickup");
    expect(created.body.address_id).toBeNull();
    expect(created.body.platform_fee_amount).toBe(1);
    expect(created.body.business_commission_amount).toBe(0);

    const accepted = await http
      .post(`/api/admin/businesses/${business.id}/orders/${created.body.id}/status`, {
        status: "accepted",
      })
      .set(bearer(admin.token));
    expect(accepted.status).toBe(200);

    const delivered = await http
      .post(`/api/admin/businesses/${business.id}/orders/${created.body.id}/status`, {
        status: "delivered",
      })
      .set(bearer(admin.token));
    expect(delivered.status).toBe(200);
    expect(delivered.body.status).toBe("delivered");
  });

  it("guarda la configuración de venta directa desde el panel del negocio", async () => {
    await pool.query(
      "UPDATE businesses SET self_fulfillment_status = 'approved' WHERE id = $1",
      [business.id]
    );
    const res = await http
      .put(`/api/admin/businesses/${business.id}`, {
        direct_sales_enabled: true,
        direct_delivery_mode: "blocks",
        direct_delivery_block_meters: 200,
        direct_delivery_block_price: 3,
        direct_delivery_max_distance_km: 4,
        direct_delivery_time_estimate: "20-30 min",
      })
      .set(bearer(admin.token));

    expect(res.status).toBe(200);
    expect(res.body.direct_sales_enabled).toBe(true);
    expect(res.body.direct_delivery_mode).toBe("blocks");
    expect(Number(res.body.direct_delivery_block_meters)).toBe(200);
    expect(Number(res.body.direct_delivery_max_distance_km)).toBe(4);
    expect(res.body.direct_delivery_time_estimate).toBe("20-30 min");
  });
});
