import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  api,
  bearer,
  createAddress,
  createBusiness,
  createProduct,
  registerUser,
  resetData,
  setupTestApp,
} from "../helpers/api.js";
import { alertUnacceptedOrders } from "../../src/services/orderAlerts.js";

const originalFetch = global.fetch;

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
  global.fetch = async () => ({ ok: true, json: async () => ({}) });
});

afterAll(async () => {
  global.fetch = originalFetch;
  delete process.env.TELEGRAM_BOT_TOKEN;
  delete process.env.TELEGRAM_CHAT_ID;
  delete process.env.ORDER_PENDING_ALERT_MINUTES;
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  process.env.TELEGRAM_BOT_TOKEN = "test-token";
  process.env.TELEGRAM_CHAT_ID = "999";
  process.env.ORDER_PENDING_ALERT_MINUTES = "0";
  customer = await registerUser(app, { phone: "3377770001", first: "Cli" });
  business = await createBusiness(pool, { maxKm: 5 });
  product = await createProduct(pool, business.id, { price: 5 });
  address = await createAddress(pool, customer.uid);
});

const orderPayload = () => ({
  business_id: business.id,
  address_id: address.id,
  items: [{ product_id: product.id, quantity: 1 }],
  current_latitude: address.latitude,
  current_longitude: address.longitude,
});

const db = (text, params) => pool.query(text, params);

const telegramRows = async (event) => {
  const { rows } = await pool.query(
    "SELECT event, recipient_role, status FROM notifications WHERE channel = 'telegram' AND event = $1",
    [event]
  );
  return rows;
};

describe("alertas por Telegram", () => {
  it("alerta al grupo al crear el pedido y cuando no hay repartidor en zona", async () => {
    const created = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));
    expect(created.status).toBe(201);

    const createdRows = await telegramRows("order_created");
    expect(createdRows).toHaveLength(1);
    expect(createdRows[0].recipient_role).toBe("super");
    expect(createdRows[0].status).toBe("sent");

    const noDriver = await telegramRows("order_no_driver");
    expect(noDriver).toHaveLength(1);
  });

  it("alerta la cancelación hecha por el cliente", async () => {
    const created = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));
    const cancelled = await http
      .post(`/api/orders/${created.body.id}/cancel`)
      .set(bearer(customer.token));
    expect(cancelled.status).toBe(200);

    const rows = await telegramRows("order_status_changed");
    expect(rows).toHaveLength(1);
  });

  it("alerta la solicitud para ser repartidor", async () => {
    const res = await http.post("/api/profile/become-driver").set(bearer(customer.token));
    expect(res.status).toBe(200);

    const rows = await telegramRows("driver_request");
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("sent");
  });

  it("alerta (una sola vez) los pedidos pendientes sin aceptar", async () => {
    process.env.ORDER_PENDING_ALERT_MINUTES = "10";
    const created = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));
    await pool.query(
      "UPDATE orders SET created_at = now() - interval '20 minutes', updated_at = now() - interval '20 minutes' WHERE id = $1",
      [created.body.id]
    );

    const first = await alertUnacceptedOrders(db);
    expect(first).toBe(1);
    expect(await telegramRows("order_unaccepted")).toHaveLength(1);

    const second = await alertUnacceptedOrders(db);
    expect(second).toBe(0);
    expect(await telegramRows("order_unaccepted")).toHaveLength(1);
  });

  it("no envía nada sin configuración de Telegram", async () => {
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_CHAT_ID;

    await http.post("/api/orders", orderPayload()).set(bearer(customer.token));

    const all = await pool.query("SELECT id FROM notifications WHERE channel = 'telegram'");
    expect(all.rowCount).toBe(0);
  });
});
