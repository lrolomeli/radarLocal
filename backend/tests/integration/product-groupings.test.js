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

let app;
let pool;
let http;
let admin;
let customer;
let business;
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
  admin = await registerUser(app, { phone: "3366660001", first: "Admin" });
  customer = await registerUser(app, { phone: "3366660002", first: "Cliente" });
  business = await createBusiness(pool, { maxKm: 5 });
  await pool.query(
    "INSERT INTO business_members (user_id, business_id, role) VALUES ($1, $2, 'admin')",
    [admin.uid, business.id]
  );
  address = await createAddress(pool, customer.uid);
});

describe("agrupadores", () => {
  it("crea, lista con conteo y asigna productos", async () => {
    const a = await createProduct(pool, business.id, { name: "Aguacate pieza", price: 10 });
    const b = await createProduct(pool, business.id, { name: "Aguacate kilo", price: 45, unit: "kg" });

    const created = await http
      .post(`/api/admin/businesses/${business.id}/groupings`, { name: "Aguacate" })
      .set(bearer(admin.token));
    expect(created.status).toBe(201);
    const groupingId = created.body.id;

    await http
      .put(`/api/admin/businesses/${business.id}/groupings/${groupingId}/products`, {
        product_ids: [a.id, b.id],
      })
      .set(bearer(admin.token));

    const list = await http
      .get(`/api/admin/businesses/${business.id}/groupings`)
      .set(bearer(admin.token));
    expect(list.status).toBe(200);
    expect(list.body[0].product_count).toBe(2);

    const detail = await http
      .get(`/api/admin/businesses/${business.id}/groupings/${groupingId}`)
      .set(bearer(admin.token));
    expect(detail.body.products.map((p) => p.id).sort()).toEqual([a.id, b.id].sort());
  });

  it("eliminar el agrupador desasigna sus productos", async () => {
    const a = await createProduct(pool, business.id, { name: "Refresco 1L", price: 20 });
    const created = await http
      .post(`/api/admin/businesses/${business.id}/groupings`, { name: "Refresco" })
      .set(bearer(admin.token));
    await http
      .put(`/api/admin/businesses/${business.id}/groupings/${created.body.id}/products`, {
        product_ids: [a.id],
      })
      .set(bearer(admin.token));

    const res = await http
      .delete(`/api/admin/businesses/${business.id}/groupings/${created.body.id}`)
      .set(bearer(admin.token));
    expect(res.status).toBe(200);

    const { rows: links } = await pool.query(
      "SELECT * FROM grouping_products WHERE product_id = $1",
      [a.id]
    );
    expect(links).toHaveLength(0);

    const { rows: still } = await pool.query("SELECT id FROM products WHERE id = $1", [a.id]);
    expect(still).toHaveLength(1);
  });

  it("un producto puede pertenecer a varios agrupadores", async () => {
    const a = await createProduct(pool, business.id, { name: "Manzana", price: 10 });
    const fruits = await http
      .post(`/api/admin/businesses/${business.id}/groupings`, { name: "Frutas" })
      .set(bearer(admin.token));
    const offers = await http
      .post(`/api/admin/businesses/${business.id}/groupings`, { name: "Ofertas" })
      .set(bearer(admin.token));

    for (const grouping of [fruits, offers]) {
      await http
        .put(`/api/admin/businesses/${business.id}/groupings/${grouping.body.id}/products`, {
          product_ids: [a.id],
        })
        .set(bearer(admin.token));
    }

    const list = await http
      .get(`/api/admin/businesses/${business.id}/groupings`)
      .set(bearer(admin.token));
    const counts = Object.fromEntries(list.body.map((g) => [g.name, g.product_count]));
    expect(counts.Frutas).toBe(1);
    expect(counts.Ofertas).toBe(1);
  });

  it("no asigna al agrupador productos de otro negocio", async () => {
    const otherBusiness = await createBusiness(pool, { name: "Otro Negocio" });
    const foreign = await createProduct(pool, otherBusiness.id, { name: "Ajeno", price: 5 });
    const created = await http
      .post(`/api/admin/businesses/${business.id}/groupings`, { name: "Mío" })
      .set(bearer(admin.token));

    await http
      .put(`/api/admin/businesses/${business.id}/groupings/${created.body.id}/products`, {
        product_ids: [foreign.id],
      })
      .set(bearer(admin.token));

    const { rows } = await pool.query(
      "SELECT * FROM grouping_products WHERE grouping_id = $1 AND product_id = $2",
      [created.body.id, foreign.id]
    );
    expect(rows).toHaveLength(0);
  });
});

describe("variantes de producto", () => {
  it("guarda y devuelve opciones al crear y editar", async () => {
    const created = await http
      .post(`/api/admin/businesses/${business.id}/products`, {
        name: "Playera",
        price: 199,
        options: [{ name: "Talla", values: ["S", "M", "L"] }],
      })
      .set(bearer(admin.token));
    expect(created.status).toBe(201);
    expect(created.body.options[0].name).toBe("Talla");
    expect(created.body.options[0].values).toHaveLength(3);

    const list = await http
      .get(`/api/admin/businesses/${business.id}/products`)
      .set(bearer(admin.token));
    const product = list.body.find((p) => p.id === created.body.id);
    expect(product.options[0].values.map((v) => v.name)).toEqual(["S", "M", "L"]);

    await http
      .put(`/api/admin/businesses/${business.id}/products/${created.body.id}`, {
        options: [{ name: "Color", values: ["Rojo", "Azul"] }],
      })
      .set(bearer(admin.token));
    const updated = await http
      .get(`/api/admin/businesses/${business.id}/products`)
      .set(bearer(admin.token));
    expect(updated.body.find((p) => p.id === created.body.id).options[0].name).toBe("Color");
  });

  it("el storefront devuelve agrupadores y opciones", async () => {
    const product = await createProduct(pool, business.id, { name: "Torta", price: 50 });
    await pool.query(
      "INSERT INTO product_option_types (product_id, name, sort_order) VALUES ($1, 'Pan', 0) RETURNING id",
      [product.id]
    );
    const type = await pool.query("SELECT id FROM product_option_types WHERE product_id = $1", [
      product.id,
    ]);
    await pool.query(
      "INSERT INTO product_option_values (option_type_id, name, sort_order) VALUES ($1, 'Blanco', 0)",
      [type.rows[0].id]
    );
    await pool.query(
      "INSERT INTO groupings (business_id, name) VALUES ($1, 'Tortas') RETURNING id",
      [business.id]
    );
    const grouping = await pool.query("SELECT id FROM groupings WHERE business_id = $1", [
      business.id,
    ]);
    await pool.query(
      "INSERT INTO grouping_products (grouping_id, product_id) VALUES ($1, $2)",
      [grouping.rows[0].id, product.id]
    );

    const res = await http.get(`/api/businesses/${business.slug}`);
    expect(res.status).toBe(200);
    expect(res.body.groupings[0].name).toBe("Tortas");
    const sp = res.body.products.find((p) => p.id === product.id);
    expect(sp.grouping_ids).toContain(grouping.rows[0].id);
    expect(sp.options[0].values[0].name).toBe("Blanco");
  });

  it("persiste variant_label en la orden", async () => {
    const product = await createProduct(pool, business.id, { name: "Café", price: 30 });
    const res = await http
      .post("/api/orders", {
        business_id: business.id,
        address_id: address.id,
        items: [
          {
            product_id: product.id,
            quantity: 1,
            variant_label: "Tamaño: Grande · Color: Azul",
          },
        ],
        current_latitude: address.latitude,
        current_longitude: address.longitude,
      })
      .set(bearer(customer.token));
    expect(res.status).toBe(201);

    const mine = await http.get("/api/orders/mine").set(bearer(customer.token));
    expect(mine.body[0].items[0].variant_label).toBe("Tamaño: Grande · Color: Azul");
  });
});
