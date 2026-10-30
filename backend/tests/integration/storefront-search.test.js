import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import { api, createBusiness, createProduct, resetData, setupTestApp } from "../helpers/api.js";

let app;
let pool;
let http;

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
});

describe("storefront product search", () => {
  it("devuelve productos disponibles de negocios activos", async () => {
    const business = await createBusiness(pool, { name: "Frutería Test" });
    await createProduct(pool, business.id, { name: "Manzana roja", price: 10 });
    await createProduct(pool, business.id, { name: "Plátano", price: 8 });

    const res = await http.get("/api/businesses/products?search=manzana");

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].name).toBe("Manzana roja");
    expect(res.body[0].business.slug).toBe(business.slug);
    expect(res.body[0].business.name).toBe("Frutería Test");
  });

  it("excluye productos no disponibles y negocios inactivos", async () => {
    const active = await createBusiness(pool, { name: "Activo" });
    await createProduct(pool, active.id, { name: "Producto activo", price: 5 });
    const unavailable = await createProduct(pool, active.id, { name: "Producto agotado", price: 5 });
    await pool.query("UPDATE products SET available = false WHERE id = $1", [unavailable.id]);
    await createProduct(pool, active.id, { name: "Producto sin stock", price: 5, stock: 0 });

    const inactive = await createBusiness(pool, { name: "Inactivo" });
    await createProduct(pool, inactive.id, { name: "Producto inactivo", price: 5 });
    await pool.query("UPDATE businesses SET active = false WHERE id = $1", [inactive.id]);

    const res = await http.get("/api/businesses/products?search=producto");
    const names = res.body.map((row) => row.name);

    expect(names).toContain("Producto activo");
    expect(names).not.toContain("Producto agotado");
    expect(names).not.toContain("Producto sin stock");
    expect(names).not.toContain("Producto inactivo");
  });

  it("muestra productos de negocios cercanos y lejanos con su distancia", async () => {
    const near = await createBusiness(pool, { name: "Cerca" });
    await createProduct(pool, near.id, { name: "Producto cercano", price: 5 });

    const far = await createBusiness(pool, { name: "Lejos" });
    await createProduct(pool, far.id, { name: "Producto lejano", price: 5 });
    await pool.query(
      "UPDATE businesses SET address = jsonb_set(address, '{latitude}', '21.5') WHERE id = $1",
      [far.id]
    );

    const res = await http.get("/api/businesses/products?search=producto&lat=20.6597&lng=-103.3496");
    const names = res.body.map((row) => row.name);

    expect(names).toContain("Producto cercano");
    expect(names).toContain("Producto lejano");
    const byName = Object.fromEntries(res.body.map((row) => [row.name, row]));
    expect(byName["Producto cercano"].business.distance_km).toBeLessThan(
      byName["Producto lejano"].business.distance_km
    );
  });

  it("devuelve vacío sin término de búsqueda", async () => {
    const business = await createBusiness(pool);
    await createProduct(pool, business.id, { name: "Algo", price: 5 });

    const res = await http.get("/api/businesses/products");

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

describe("storefront business search", () => {
  it("devuelve negocios activos por nombre", async () => {
    const business = await createBusiness(pool, { name: "Frutería El Sol" });

    const res = await http.get("/api/businesses?search=el%20sol");

    expect(res.status).toBe(200);
    expect(res.body.map((row) => row.slug)).toContain(business.slug);
  });

  it("devuelve negocios por descripción sin distinguir acentos", async () => {
    const business = await createBusiness(pool, {
      name: "Don Pancho",
      description: "Panadería artesanal y repostería",
    });

    const res = await http.get("/api/businesses?search=panaderia");

    expect(res.body.map((row) => row.slug)).toContain(business.slug);
  });

  it("devuelve negocios por categoría con y sin guiones", async () => {
    const business = await createBusiness(pool, {
      name: "La Canasta",
      category: "frutas-verduras",
    });

    const withSpaces = await http.get("/api/businesses?search=frutas%20y%20verduras");
    const withKey = await http.get("/api/businesses?search=frutas-verduras");

    expect(withSpaces.body.map((row) => row.slug)).toContain(business.slug);
    expect(withKey.body.map((row) => row.slug)).toContain(business.slug);
  });

  it("excluye negocios inactivos", async () => {
    const inactive = await createBusiness(pool, { name: "Farmacia Cerrada", category: "farmacia" });
    await pool.query("UPDATE businesses SET active = false WHERE id = $1", [inactive.id]);

    const res = await http.get("/api/businesses?search=farmacia");

    expect(res.body.map((row) => row.slug)).not.toContain(inactive.slug);
  });
});
