import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import request from "supertest";
import {
  api,
  bearer,
  createAddress,
  createBusiness,
  makeSuperAdmin,
  registerUser,
  setupTestApp,
} from "../helpers/api.js";

let app;
let pool;
let superAdmin;
let customer;
let business;
let address;
let from;
let to;

const iso = (date) => date.toISOString().slice(0, 10);
const daysAgo = (days) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
};

const insertOrder = async ({
  orderNumber,
  status = "delivered",
  subtotal,
  total,
  commission = 0,
  businessCommission = 0,
  discount = 0,
  createdAt,
  deliveredAt = null,
}) => {
  const { rows } = await pool.query(
    `INSERT INTO orders
       (order_number, user_id, business_id, status, items_count, subtotal, delivery_fee,
        total, commission_amount, business_commission_amount, discount_amount, created_at, delivered_at)
     VALUES ($1, $2, $3, $4, 1, $5, 0, $6, $7, $8, $9, $10, $11)
     RETURNING *`,
    [
      orderNumber,
      customer.uid,
      business.id,
      status,
      subtotal,
      total,
      commission,
      businessCommission,
      discount,
      createdAt,
      deliveredAt,
    ]
  );
  return rows[0];
};

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  superAdmin = await registerUser(app, { phone: "3390000001", first: "Super" });
  await makeSuperAdmin(pool, superAdmin.uid);
  customer = await registerUser(app, { phone: "3390000002", first: "Cliente" });
  business = await createBusiness(pool, { name: "Tienda Analytics" });
  address = await createAddress(pool, customer.uid);
  expect(address.id).toBeTruthy();

  to = iso(new Date());
  from = iso(daysAgo(29));
  const previousTo = iso(daysAgo(30));
  const previousFrom = iso(daysAgo(59));

  await insertOrder({
    orderNumber: "AYT-900001",
    subtotal: 600,
    total: 650,
    commission: 20,
    businessCommission: 10,
    discount: 5,
    createdAt: `${from}T10:00:00`,
    deliveredAt: `${from}T12:00:00`,
  });
  await insertOrder({
    orderNumber: "AYT-900002",
    subtotal: 400,
    total: 430,
    createdAt: `${from}T13:00:00`,
    deliveredAt: `${from}T14:00:00`,
  });
  await insertOrder({
    orderNumber: "AYT-900003",
    status: "cancelled",
    subtotal: 300,
    total: 300,
    createdAt: `${from}T15:00:00`,
  });
  await insertOrder({
    orderNumber: "AYT-900004",
    subtotal: 900,
    total: 950,
    commission: 30,
    businessCommission: 5,
    createdAt: `${previousFrom}T10:00:00`,
    deliveredAt: `${previousTo}T12:00:00`,
  });
});

afterAll(async () => {
  await pool.end();
});

const auth = (user) => bearer(user.token);
const url = (path) => `/api/_super/${path}`;

describe("inteligencia de negocio · super admin", () => {
  it("niega el acceso a usuarios que no son super admin", async () => {
    const res = await api(app)
      .get(`${url("analytics/overview")}?from=${from}&to=${to}`)
      .set(auth(customer));
    expect(res.status).toBe(403);
  });

  it("calcula KPIs, series e insights solo con pedidos entregados", async () => {
    const res = await api(app)
      .get(`${url("analytics/overview")}?from=${from}&to=${to}`)
      .set(auth(superAdmin));

    expect(res.status).toBe(200);
    expect(res.body.kpis.app_sales).toBe(1000);
    expect(res.body.kpis.orders).toBe(2);
    expect(res.body.kpis.platform_revenue).toBe(30);
    expect(res.body.kpis.subsidies).toBe(5);
    expect(res.body.kpis.lost_orders).toBe(1);
    expect(res.body.kpis.take_rate).toBe(3);
    expect(res.body.series.length).toBeGreaterThan(0);
    expect(Array.isArray(res.body.insights)).toBe(true);
    expect(res.body.valuation.range.low).toBeGreaterThan(0);
  });

  it("calcula retención, operación y ROI por negocio", async () => {
    const growth = await api(app)
      .get(`${url("analytics/growth")}?from=${from}&to=${to}`)
      .set(auth(superAdmin));
    expect(growth.status).toBe(200);
    expect(growth.body.kpis.customers).toBe(1);
    expect(growth.body.kpis.repeat_rate).toBe(100);

    const operations = await api(app)
      .get(`${url("analytics/operations")}?from=${from}&to=${to}`)
      .set(auth(superAdmin));
    expect(operations.status).toBe(200);
    expect(operations.body.products.length).toBe(0);
    expect(operations.body.demand.hours.length).toBe(24);

    const businesses = await api(app)
      .get(`${url("analytics/businesses")}?from=${from}&to=${to}`)
      .set(auth(superAdmin));
    expect(businesses.status).toBe(200);
    const row = businesses.body.businesses.find((item) => item.id === business.id);
    expect(row.app_sales).toBe(1000);
    expect(row.platform_revenue).toBe(30);
  });

  it("registra, edita, lista y elimina ventas externas", async () => {
    const created = await api(app)
      .post(url("external-sales"))
      .set(auth(superAdmin))
      .send({
        sale_date: to,
        business_id: business.id,
        amount: 500,
        cost: 300,
        channel: "whatsapp",
        description: "Venta por WhatsApp",
      });
    expect(created.status).toBe(201);
    expect(created.body.amount).toBe("500.00");

    const listed = await api(app)
      .get(`${url("external-sales")}?from=${from}&to=${to}`)
      .set(auth(superAdmin));
    expect(listed.status).toBe(200);
    expect(listed.body.total).toBe(1);
    expect(listed.body.summary.revenue).toBe(500);
    expect(listed.body.summary.gross_margin).toBe(200);

    const updated = await api(app)
      .put(`${url(`external-sales/${created.body.id}`)}`)
      .set(auth(superAdmin))
      .send({
        sale_date: to,
        business_id: business.id,
        amount: 600,
        cost: 300,
        channel: "phone",
      });
    expect(updated.status).toBe(200);
    expect(updated.body.amount).toBe("600.00");

    const removed = await api(app)
      .delete(`${url(`external-sales/${created.body.id}`)}`)
      .set(auth(superAdmin));
    expect(removed.status).toBe(200);
  });

  it("exige la clave del panel en mutaciones", async () => {
    const res = await request(app)
      .post(url("external-sales"))
      .set(auth(superAdmin))
      .send({ sale_date: to, amount: 100 });
    expect(res.status).toBe(403);
  });

  it("previsualiza e importa CSV con validación por fila", async () => {
    const csv = [
      "fecha,negocio,canal,monto,costo,descripcion,cliente,telefono,notas,referencia",
      `${to},${business.slug},whatsapp,250,100,Pedido 1,Ana,3311111111,,WA-1`,
      `${to},${business.slug},phone,150,0,Pedido 2,Luis,3311111112,,WA-2`,
      "fecha-invalida,no-existe,whatsapp,100,0,Error,,,",
    ].join("\n");

    const preview = await request(app)
      .post(`${url("external-sales/import")}?dry_run=1`)
      .set(auth(superAdmin))
      .set("x-super-key", process.env.SUPER_ADMIN_SECURITY_KEY)
      .attach("file", Buffer.from(csv), "ventas.csv");
    expect(preview.status).toBe(200);
    expect(preview.body.valid).toBe(2);
    expect(preview.body.errors.length).toBe(1);

    const blocked = await request(app)
      .post(url("external-sales/import"))
      .set(auth(superAdmin))
      .set("x-super-key", process.env.SUPER_ADMIN_SECURITY_KEY)
      .attach("file", Buffer.from(csv), "ventas.csv");
    expect(blocked.status).toBe(400);

    const validCsv = csv.split("\n").slice(0, 3).join("\n");
    const imported = await request(app)
      .post(url("external-sales/import"))
      .set(auth(superAdmin))
      .set("x-super-key", process.env.SUPER_ADMIN_SECURITY_KEY)
      .attach("file", Buffer.from(validCsv), "ventas.csv");
    expect(imported.status).toBe(200);
    expect(imported.body.imported).toBe(2);

    const listed = await api(app)
      .get(`${url("external-sales")}?from=${from}&to=${to}`)
      .set(auth(superAdmin));
    expect(listed.body.total).toBe(2);
  });
});
