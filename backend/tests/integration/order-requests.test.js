import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  api,
  bearer,
  createBusiness,
  makeSuperAdmin,
  registerUser,
  resetData,
  setupTestApp,
} from "../helpers/api.js";

let app;
let pool;
let http;
let customer;
let admin;
let otherAdmin;
let superAdmin;
let business;
let otherBusiness;

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  customer = await registerUser(app, { phone: "3366660001", first: "Cliente" });
  admin = await registerUser(app, { phone: "3366660002", first: "Admin" });
  otherAdmin = await registerUser(app, { phone: "3366660003", first: "Otro" });
  superAdmin = await registerUser(app, { phone: "3366660004", first: "Super" });
  await makeSuperAdmin(pool, superAdmin.uid);

  business = await createBusiness(pool, { name: "Tienda sin productos" });
  otherBusiness = await createBusiness(pool, { name: "Otra tienda" });

  await pool.query(
    `INSERT INTO business_members (business_id, user_id, role)
     VALUES ($1, $2, 'admin'), ($3, $4, 'admin')`,
    [business.id, admin.uid, otherBusiness.id, otherAdmin.uid]
  );
});

const createRequest = (overrides = {}) =>
  http
    .post("/api/order-requests", {
      business_id: business.id,
      message: "Quiero 2 kg de tortillas y un refresco",
      ...overrides,
    })
    .set(bearer(customer.token));

describe("solicitudes de pedido libre", () => {
  it("crea una solicitud con folio y estado pendiente", async () => {
    const res = await createRequest();

    expect(res.status).toBe(201);
    expect(res.body.request_number).toMatch(/^SOL-\d{6}$/);
    expect(res.body.status).toBe("pending");
    expect(res.body.business.id).toBe(business.id);
    expect(res.body.message).toBe("Quiero 2 kg de tortillas y un refresco");
    expect(res.body.internal_note).toBeUndefined();
  });

  it("exige sesión y un mensaje válido", async () => {
    const anonymous = await http.post("/api/order-requests", {
      business_id: business.id,
      message: "Quiero algo",
    });
    expect(anonymous.status).toBe(401);

    const empty = await createRequest({ message: "   " });
    expect(empty.status).toBe(400);
    expect(empty.body.code).toBe("order_request_message_required");

    const short = await createRequest({ message: "Hola" });
    expect(short.status).toBe(400);
    expect(short.body.code).toBe("order_request_message_too_short");

    const long = await createRequest({ message: "x".repeat(1001) });
    expect(long.status).toBe(400);
    expect(long.body.code).toBe("order_request_message_too_long");
  });

  it("rechaza negocios inactivos, pausados o bloqueados por comisión", async () => {
    const inactive = await createBusiness(pool, { name: "Inactiva" });
    await pool.query("UPDATE businesses SET active = false WHERE id = $1", [inactive.id]);
    const inactiveRes = await createRequest({ business_id: inactive.id });
    expect(inactiveRes.status).toBe(404);

    const paused = await createBusiness(pool, { name: "Pausada", ordersPaused: true });
    const pausedRes = await createRequest({ business_id: paused.id });
    expect(pausedRes.status).toBe(403);
    expect(pausedRes.body.code).toBe("orders_paused");

    const blocked = await createBusiness(pool, { name: "Bloqueada" });
    await pool.query("UPDATE businesses SET commission_blocked = true WHERE id = $1", [blocked.id]);
    const blockedRes = await createRequest({ business_id: blocked.id });
    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.code).toBe("business_commission_blocked");
  });

  it("limita a cinco solicitudes por hora por usuario", async () => {
    for (let index = 0; index < 5; index++) {
      const res = await createRequest({ message: `Solicitud número ${index}` });
      expect(res.status).toBe(201);
    }

    const sixth = await createRequest({ message: "Solicitud número 6" });
    expect(sixth.status).toBe(429);
    expect(sixth.body.code).toBe("too_many_requests");
  });

  it("el negocio ve solo sus solicitudes y puede atenderlas", async () => {
    const created = await createRequest();

    const list = await http
      .get(`/api/admin/businesses/${business.id}/order-requests`)
      .set(bearer(admin.token));
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].request_number).toBe(created.body.request_number);

    const otherList = await http
      .get(`/api/admin/businesses/${otherBusiness.id}/order-requests`)
      .set(bearer(otherAdmin.token));
    expect(otherList.status).toBe(200);
    expect(otherList.body).toHaveLength(0);

    const update = await http
      .post(`/api/admin/businesses/${business.id}/order-requests/${created.body.id}/status`, {
        status: "attended",
        internal_note: "Confirmado por WhatsApp",
      })
      .set(bearer(admin.token));
    expect(update.status).toBe(200);
    expect(update.body.status).toBe("attended");
    expect(update.body.internal_note).toBe("Confirmado por WhatsApp");
    expect(update.body.handled_by).toBe(admin.uid);
  });

  it("no permite que un admin de otro negocio actualice la solicitud", async () => {
    const created = await createRequest();

    const res = await http
      .post(
        `/api/admin/businesses/${otherBusiness.id}/order-requests/${created.body.id}/status`,
        { status: "attended" }
      )
      .set(bearer(otherAdmin.token));

    expect(res.status).toBe(404);
    expect(res.body.code).toBe("order_request_not_found");
  });

  it("el super admin ve todas y puede cambiar el estado", async () => {
    const created = await createRequest();

    const list = await http
      .get("/api/_super/order-requests")
      .set(bearer(superAdmin.token));
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);
    expect(list.body.requests[0].request_number).toBe(created.body.request_number);

    const update = await http
      .post(`/api/_super/order-requests/${created.body.id}/status`, { status: "cancelled" })
      .set(bearer(superAdmin.token));
    expect(update.status).toBe(200);
    expect(update.body.status).toBe("cancelled");

    const filtered = await http
      .get("/api/_super/order-requests?status=pending")
      .set(bearer(superAdmin.token));
    expect(filtered.body.total).toBe(0);
  });

  it("el cliente ve sus solicitudes sin la nota interna", async () => {
    const created = await createRequest();
    await http
      .post(`/api/admin/businesses/${business.id}/order-requests/${created.body.id}/status`, {
        status: "attended",
        internal_note: "Nota privada del negocio",
      })
      .set(bearer(admin.token));

    const mine = await http
      .get("/api/order-requests/mine")
      .set(bearer(customer.token));
    expect(mine.status).toBe(200);
    expect(mine.body).toHaveLength(1);
    expect(mine.body[0].status).toBe("attended");
    expect(mine.body[0].internal_note).toBeUndefined();
  });

  it("registra la notificación de la solicitud", async () => {
    await createRequest();

    const { rows } = await pool.query(
      "SELECT event, channel, status FROM notifications WHERE event = 'order_request_created'"
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.status === "skipped")).toBe(true);
  });
});
