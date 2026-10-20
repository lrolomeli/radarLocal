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
let driver;
let business;
let product;
let address;
let farAddress;
let superAdmin;

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

const createOrder = async (orderAddress) => {
  const res = await http
    .post("/api/orders", {
      business_id: business.id,
      address_id: orderAddress.id,
      items: [{ product_id: product.id, quantity: 1 }],
      current_latitude: orderAddress.latitude,
      current_longitude: orderAddress.longitude,
    })
    .set(bearer(customer.token));
  return res.body;
};

beforeEach(async () => {
  await resetData(pool);
  customer = await registerUser(app, { phone: "3344440001", first: "Cliente" });
  driver = await registerUser(app, { phone: "3344440002", first: "Repa" });
  business = await createBusiness(pool, { maxKm: 50 });
  product = await createProduct(pool, business.id, { price: 5 });
  address = await createAddress(pool, customer.uid);
  farAddress = await createAddress(pool, customer.uid, { lat: 20.75, lng: -103.4 });
  await createDriver(pool, driver.uid);
  superAdmin = await registerUser(app, { phone: "3344440003", first: "Super" });
  await makeSuperAdmin(pool, superAdmin.uid);
});

describe("super admin: órdenes activas", () => {
  it("lista todas las activas sin filtro de zona y con contactos completos", async () => {
    const near = await createOrder(address);
    const far = await createOrder(farAddress);

    const accepted = await http
      .post(`/api/driver/orders/${near.id}/accept`)
      .set(bearer(driver.token));
    expect(accepted.status).toBe(200);

    const res = await http.get("/api/_super/orders?active=1").set(bearer(superAdmin.token));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.orders).toHaveLength(2);
    expect(res.body.has_more).toBe(false);

    const ids = res.body.orders.map((order) => order.id);
    expect(ids).toContain(near.id);
    expect(ids).toContain(far.id);

    const acceptedOrder = res.body.orders.find((order) => order.id === near.id);
    expect(acceptedOrder.client_email).toBe(customer.email);
    expect(acceptedOrder.client_phone).toBe("3344440001");
    expect(acceptedOrder.business_name).toBe(business.name);
    expect(acceptedOrder.driver_first_name).toBe("Repa");

    const pendingOnly = await http
      .get("/api/_super/orders?status=pending")
      .set(bearer(superAdmin.token));
    expect(pendingOnly.body.total).toBe(1);
    expect(pendingOnly.body.orders).toHaveLength(1);
    expect(pendingOnly.body.orders[0].id).toBe(far.id);
  });

  it("excluye entregadas y canceladas de la vista activa", async () => {
    const order = await createOrder(address);
    await http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(driver.token));
    await http.post(`/api/_super/orders/${order.id}/delivered`).set(bearer(superAdmin.token));

    const active = await http
      .get("/api/_super/orders?active=1")
      .set(bearer(superAdmin.token));
    expect(active.body.orders).toHaveLength(0);

    const delivered = await http
      .get("/api/_super/orders?status=delivered")
      .set(bearer(superAdmin.token));
    expect(delivered.body.orders).toHaveLength(1);
    expect(delivered.body.orders[0].id).toBe(order.id);
  });
});

describe("super admin: búsqueda, filtros y paginación", () => {
  it("busca por número, teléfono, negocio y repartidor", async () => {
    const order = await createOrder(address);
    await http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(driver.token));

    const byNumber = await http
      .get(`/api/_super/orders?q=${encodeURIComponent(order.order_number)}`)
      .set(bearer(superAdmin.token));
    expect(byNumber.body.orders.map((o) => o.id)).toEqual([order.id]);

    const byPhone = await http
      .get("/api/_super/orders?q=3344440001")
      .set(bearer(superAdmin.token));
    expect(byPhone.body.orders.map((o) => o.id)).toEqual([order.id]);

    const byBusiness = await http
      .get(`/api/_super/orders?q=${encodeURIComponent(business.name)}`)
      .set(bearer(superAdmin.token));
    expect(byBusiness.body.orders.map((o) => o.id)).toEqual([order.id]);

    const byDriver = await http
      .get("/api/_super/orders?q=Repa")
      .set(bearer(superAdmin.token));
    expect(byDriver.body.orders.map((o) => o.id)).toEqual([order.id]);

    const noMatch = await http
      .get("/api/_super/orders?q=inexistente")
      .set(bearer(superAdmin.token));
    expect(noMatch.body.orders).toHaveLength(0);
  });

  it("filtra por negocio y rango de fechas", async () => {
    const otherBusiness = await createBusiness(pool, { name: "Otra Tienda", maxKm: 50 });
    const otherProduct = await createProduct(pool, otherBusiness.id, { price: 7 });

    const first = await createOrder(address);
    const second = await http
      .post("/api/orders", {
        business_id: otherBusiness.id,
        address_id: address.id,
        items: [{ product_id: otherProduct.id, quantity: 1 }],
        current_latitude: address.latitude,
        current_longitude: address.longitude,
      })
      .set(bearer(customer.token));
    expect(second.status).toBe(201);

    const byBusiness = await http
      .get(`/api/_super/orders?business_id=${otherBusiness.id}`)
      .set(bearer(superAdmin.token));
    expect(byBusiness.body.orders.map((o) => o.id)).toEqual([second.body.id]);

    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const inRange = await http
      .get(`/api/_super/orders?from=${today}&to=${today}`)
      .set(bearer(superAdmin.token));
    expect(inRange.body.orders.map((o) => o.id).sort()).toEqual([first.id, second.body.id].sort());

    const outOfRange = await http
      .get(`/api/_super/orders?from=${tomorrow}`)
      .set(bearer(superAdmin.token));
    expect(outOfRange.body.orders).toHaveLength(0);
  });

  it("pagina con total y has_more", async () => {
    await createOrder(address);
    await createOrder(address);
    await createOrder(address);

    const firstPage = await http
      .get("/api/_super/orders?limit=2&offset=0")
      .set(bearer(superAdmin.token));
    expect(firstPage.body.total).toBe(3);
    expect(firstPage.body.orders).toHaveLength(2);
    expect(firstPage.body.has_more).toBe(true);

    const secondPage = await http
      .get("/api/_super/orders?limit=2&offset=2")
      .set(bearer(superAdmin.token));
    expect(secondPage.body.total).toBe(3);
    expect(secondPage.body.orders).toHaveLength(1);
    expect(secondPage.body.has_more).toBe(false);

    const ids = [...firstPage.body.orders, ...secondPage.body.orders].map((o) => o.id);
    expect(new Set(ids).size).toBe(3);
  });
});
