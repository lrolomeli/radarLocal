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
let businessAdmin;
let stranger;
let superAdmin;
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
  await pool.query(
    "INSERT INTO settings (key, value) VALUES ('platform_fee_rate','5') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value"
  );

  customer = await registerUser(app, { phone: "3355550001", first: "Cliente" });
  businessAdmin = await registerUser(app, { phone: "3355550002", first: "Admin" });
  stranger = await registerUser(app, { phone: "3355550003", first: "Ajeno" });
  superAdmin = await registerUser(app, { phone: "3355550004", first: "Super" });
  await makeSuperAdmin(pool, superAdmin.uid);

  business = await createBusiness(pool);
  await pool.query(
    "INSERT INTO business_members (business_id, user_id, role) VALUES ($1, $2, 'admin')",
    [business.id, businessAdmin.uid]
  );
  product = await createProduct(pool, business.id, { price: 5 });
  address = await createAddress(pool, customer.uid);
});

const orderPayload = (overrides = {}) => ({
  business_id: business.id,
  address_id: address.id,
  items: [{ product_id: product.id, quantity: 1 }],
  ...overrides,
});

const createOrder = async () => {
  const res = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));
  expect(res.status).toBe(201);
  return res.body;
};

const resolveThread = (payload, token) =>
  http.post("/api/chat/threads", payload).set(bearer(token));

const sendMessage = (threadId, body, token) =>
  http.post(`/api/chat/threads/${threadId}/messages`, { body }).set(bearer(token));

const getMessages = (threadId, token) =>
  http.get(`/api/chat/threads/${threadId}/messages`).set(bearer(token));

describe("chat por pedido", () => {
  it("permite conversar al cliente, al negocio y al super admin", async () => {
    const order = await createOrder();

    const customerThread = await resolveThread(
      { type: "order", reference_id: order.id },
      customer.token
    );
    expect(customerThread.status).toBe(200);
    expect(customerThread.body.thread.reference_number).toBe(order.order_number);
    const threadId = customerThread.body.thread.id;

    const customerMessage = await sendMessage(threadId, "¿Tienen factura?", customer.token);
    expect(customerMessage.status).toBe(201);
    expect(customerMessage.body.sender_role).toBe("customer");

    const adminThread = await resolveThread(
      { type: "order", reference_id: order.id },
      businessAdmin.token
    );
    expect(adminThread.body.thread.id).toBe(threadId);

    const businessReply = await sendMessage(threadId, "Sí, al entregar.", businessAdmin.token);
    expect(businessReply.status).toBe(201);
    expect(businessReply.body.sender_role).toBe("business");

    const superReply = await sendMessage(threadId, "También podemos ayudarte.", superAdmin.token);
    expect(superReply.status).toBe(201);
    expect(superReply.body.sender_role).toBe("super");

    const messages = await getMessages(threadId, customer.token);
    expect(messages.status).toBe(200);
    expect(messages.body.thread.is_open).toBe(true);
    expect(messages.body.messages.map((message) => message.body)).toEqual([
      "¿Tienen factura?",
      "Sí, al entregar.",
      "También podemos ayudarte.",
    ]);
  });

  it("bloquea el acceso a usuarios ajenos", async () => {
    const order = await createOrder();
    const thread = await resolveThread(
      { type: "order", reference_id: order.id },
      customer.token
    );

    const resolve = await resolveThread(
      { type: "order", reference_id: order.id },
      stranger.token
    );
    expect(resolve.status).toBe(403);

    const messages = await getMessages(thread.body.thread.id, stranger.token);
    expect(messages.status).toBe(403);
  });

  it("rechaza mensajes vacíos o demasiado largos", async () => {
    const order = await createOrder();
    const thread = await resolveThread(
      { type: "order", reference_id: order.id },
      customer.token
    );

    const empty = await sendMessage(thread.body.thread.id, "   ", customer.token);
    expect(empty.status).toBe(400);
    expect(empty.body.code).toBe("chat_message_required");

    const long = await sendMessage(thread.body.thread.id, "x".repeat(1001), customer.token);
    expect(long.status).toBe(400);
    expect(long.body.code).toBe("chat_message_too_long");
  });

  it("cierra el chat cuando el pedido deja de estar activo", async () => {
    const order = await createOrder();
    const thread = await resolveThread(
      { type: "order", reference_id: order.id },
      customer.token
    );
    await pool.query("UPDATE orders SET status = 'delivered' WHERE id = $1", [order.id]);

    const messages = await getMessages(thread.body.thread.id, customer.token);
    expect(messages.status).toBe(200);
    expect(messages.body.thread.is_open).toBe(false);

    const blocked = await sendMessage(thread.body.thread.id, "¿Sigue ahí?", customer.token);
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe("chat_closed");
  });
});

describe("chat por solicitud de texto", () => {
  it("inicia el hilo con el mensaje original de la solicitud", async () => {
    const request = await http
      .post("/api/order-requests", {
        business_id: business.id,
        message: "Necesito 2 kg de manzana",
      })
      .set(bearer(customer.token));
    expect(request.status).toBe(201);

    const thread = await resolveThread(
      { type: "order_request", reference_id: request.body.id },
      customer.token
    );
    expect(thread.status).toBe(200);

    const messages = await getMessages(thread.body.thread.id, customer.token);
    expect(messages.status).toBe(200);
    expect(messages.body.thread.reference_number).toBe(request.body.request_number);
    expect(messages.body.messages).toHaveLength(1);
    expect(messages.body.messages[0].body).toBe("Necesito 2 kg de manzana");
    expect(messages.body.messages[0].sender_role).toBe("customer");

    const reply = await sendMessage(
      thread.body.thread.id,
      "Claro, te lo llevamos.",
      businessAdmin.token
    );
    expect(reply.status).toBe(201);
  });
});

describe("bandeja y no leídos", () => {
  it("cuenta no leídos y los limpia al marcar como leído", async () => {
    const order = await createOrder();
    const thread = await resolveThread(
      { type: "order", reference_id: order.id },
      customer.token
    );
    await sendMessage(thread.body.thread.id, "Mensaje del cliente", customer.token);
    await sendMessage(thread.body.thread.id, "Respuesta del negocio", businessAdmin.token);

    const customerUnread = await http
      .get("/api/chat/unread?scope=client")
      .set(bearer(customer.token));
    expect(customerUnread.status).toBe(200);
    expect(customerUnread.body.orders[order.id]).toBe(1);
    expect(customerUnread.body.total).toBe(1);

    const customerInbox = await http
      .get("/api/chat/inbox?scope=client")
      .set(bearer(customer.token));
    expect(customerInbox.status).toBe(200);
    expect(customerInbox.body).toHaveLength(1);
    expect(customerInbox.body[0].unread_count).toBe(1);

    await http
      .post(`/api/chat/threads/${thread.body.thread.id}/read`)
      .set(bearer(customer.token));

    const afterRead = await http
      .get("/api/chat/unread?scope=client")
      .set(bearer(customer.token));
    expect(afterRead.body.total).toBe(0);
  });

  it("filtra la bandeja del negocio y valida el acceso", async () => {
    const order = await createOrder();
    const thread = await resolveThread(
      { type: "order", reference_id: order.id },
      customer.token
    );
    await sendMessage(thread.body.thread.id, "Consulta", customer.token);

    const adminInbox = await http
      .get(`/api/chat/inbox?scope=business&business_id=${business.id}`)
      .set(bearer(businessAdmin.token));
    expect(adminInbox.status).toBe(200);
    expect(adminInbox.body).toHaveLength(1);

    const customerBusinessInbox = await http
      .get(`/api/chat/inbox?scope=business&business_id=${business.id}`)
      .set(bearer(customer.token));
    expect(customerBusinessInbox.status).toBe(403);

    const superInbox = await http.get("/api/chat/inbox").set(bearer(superAdmin.token));
    expect(superInbox.status).toBe(200);
    expect(superInbox.body).toHaveLength(1);
  });
});
