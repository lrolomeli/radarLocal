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
let other;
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
  admin = await registerUser(app, { phone: "3355580001", first: "Admin" });
  other = await registerUser(app, { phone: "3355580002", first: "Otro" });
  business = await createBusiness(pool, { name: "Tienda del catálogo" });
  await pool.query(
    "INSERT INTO business_members (user_id, business_id, role) VALUES ($1, $2, 'admin')",
    [admin.uid, business.id]
  );
});

describe("catálogo configurable con/sin imágenes", () => {
  it("inicia con imágenes y el admin puede desactivarlas", async () => {
    const initial = await http.get(`/api/businesses/${business.slug}`);
    expect(initial.status).toBe(200);
    expect(initial.body.business.catalog_images_enabled).toBe(true);

    const updated = await http
      .put(`/api/admin/businesses/${business.id}`)
      .set(bearer(admin.token))
      .send({ catalog_images_enabled: false });
    expect(updated.status).toBe(200);
    expect(updated.body.catalog_images_enabled).toBe(false);

    const storefront = await http.get(`/api/businesses/${business.slug}`);
    expect(storefront.body.business.catalog_images_enabled).toBe(false);
  });

  it("excluye de la portada los negocios sin imágenes y los productos sin foto", async () => {
    const withPhoto = await createBusiness(pool, { name: "Con foto" });
    await createProduct(pool, withPhoto.id, {
      name: "Producto con foto",
      image: "/images/foto.webp",
    });

    const withoutImages = await createBusiness(pool, {
      name: "Sin imágenes",
      catalogImagesEnabled: false,
    });
    await createProduct(pool, withoutImages.id, {
      name: "Producto oculto",
      image: "/images/foto.webp",
    });

    const noPhoto = await createBusiness(pool, { name: "Sin foto de producto" });
    await createProduct(pool, noPhoto.id, { name: "Producto sin foto" });

    const stacks = await http.get("/api/businesses/product-stacks");
    expect(stacks.status).toBe(200);
    expect(stacks.body).toHaveLength(1);
    expect(stacks.body[0].business.id).toBe(withPhoto.id);
    expect(stacks.body[0].products[0].name).toBe("Producto con foto");
  });

  it("el buscador conserva los productos sin imagen y expone el flag del negocio", async () => {
    const withoutImages = await createBusiness(pool, {
      name: "Sin imágenes buscable",
      catalogImagesEnabled: false,
    });
    await createProduct(pool, withoutImages.id, { name: "Producto buscable", price: 12 });

    const res = await http.get("/api/businesses/products?search=buscable");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].name).toBe("Producto buscable");
    expect(res.body[0].business.catalog_images_enabled).toBe(false);
  });

  it("rechaza a usuarios sin acceso al negocio", async () => {
    const denied = await http
      .put(`/api/admin/businesses/${business.id}`)
      .set(bearer(other.token))
      .send({ catalog_images_enabled: false });
    expect(denied.status).toBe(403);
  });
});
