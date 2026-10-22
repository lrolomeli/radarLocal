import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  api,
  bearer,
  createBusiness,
  createProduct,
  registerUser,
  resetData,
  setupTestApp,
} from "../helpers/api.js";

let app;
let pool;
let http;
let admin;
let business;

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  admin = await registerUser(app, { phone: "3367770001", first: "Admin" });
  business = await createBusiness(pool, { maxKm: 5 });
  await pool.query(
    "INSERT INTO business_members (user_id, business_id, role) VALUES ($1, $2, 'admin')",
    [admin.uid, business.id]
  );
});

const adminProducts = async () =>
  http.get(`/api/admin/businesses/${business.id}/products`).set(bearer(admin.token));

describe("orden manual de productos", () => {
  it("reordena y el storefront respeta el orden aunque haya destacados", async () => {
    const featured = await createProduct(pool, business.id, { name: "Alfa", featured: true });
    const plain = await createProduct(pool, business.id, { name: "Zeta" });

    const res = await http
      .put(`/api/admin/businesses/${business.id}/products/order`, {
        ids: [plain.id, featured.id],
      })
      .set(bearer(admin.token));
    expect(res.status).toBe(200);

    const adminList = await adminProducts();
    expect(adminList.body.map((p) => p.id)).toEqual([plain.id, featured.id]);

    const storefront = await http.get(`/api/businesses/${business.slug}`);
    expect(storefront.status).toBe(200);
    expect(storefront.body.products.map((p) => p.id)).toEqual([plain.id, featured.id]);
    expect(storefront.body.products[1].is_featured).toBe(true);
  });

  it("rechaza ids que no pertenecen al negocio", async () => {
    const own = await createProduct(pool, business.id, { name: "Propio" });
    const other = await createBusiness(pool, { maxKm: 5 });
    const foreign = await createProduct(pool, other.id, { name: "Ajeno" });

    const res = await http
      .put(`/api/admin/businesses/${business.id}/products/order`, {
        ids: [own.id, foreign.id],
      })
      .set(bearer(admin.token));
    expect(res.status).toBe(400);
  });

  it("agrega los productos nuevos al final", async () => {
    const first = await http
      .post(`/api/admin/businesses/${business.id}/products`, { name: "Primero", price: 10 })
      .set(bearer(admin.token));
    const second = await http
      .post(`/api/admin/businesses/${business.id}/products`, { name: "Segundo", price: 20 })
      .set(bearer(admin.token));

    await http
      .put(`/api/admin/businesses/${business.id}/products/order`, {
        ids: [second.body.id, first.body.id],
      })
      .set(bearer(admin.token));

    const third = await http
      .post(`/api/admin/businesses/${business.id}/products`, { name: "Tercero", price: 30 })
      .set(bearer(admin.token));

    const list = await adminProducts();
    expect(list.body.map((p) => p.id)).toEqual([second.body.id, first.body.id, third.body.id]);
  });
});
