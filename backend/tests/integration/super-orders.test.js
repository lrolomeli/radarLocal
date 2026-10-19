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
    expect(res.body).toHaveLength(2);

    const ids = res.body.map((order) => order.id);
    expect(ids).toContain(near.id);
    expect(ids).toContain(far.id);

    const acceptedOrder = res.body.find((order) => order.id === near.id);
    expect(acceptedOrder.client_email).toBe(customer.email);
    expect(acceptedOrder.client_phone).toBe("3344440001");
    expect(acceptedOrder.driver_email).toBe(driver.email);
    expect(acceptedOrder.driver_phone).toBe("3344440002");
    expect(acceptedOrder.driver_reputation_level).toBe(0);

    const pendingOnly = await http
      .get("/api/_super/orders?status=pending")
      .set(bearer(superAdmin.token));
    expect(pendingOnly.body).toHaveLength(1);
    expect(pendingOnly.body[0].id).toBe(far.id);
  });

  it("excluye entregadas y canceladas de la vista activa", async () => {
    const order = await createOrder(address);
    await http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(driver.token));
    await http.post(`/api/_super/orders/${order.id}/delivered`).set(bearer(superAdmin.token));

    const active = await http
      .get("/api/_super/orders?active=1")
      .set(bearer(superAdmin.token));
    expect(active.body).toHaveLength(0);

    const delivered = await http
      .get("/api/_super/orders?status=delivered")
      .set(bearer(superAdmin.token));
    expect(delivered.body).toHaveLength(1);
    expect(delivered.body[0].id).toBe(order.id);
  });
});
