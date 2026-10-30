import fs from "fs";
import path from "path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
import {
  all,
  api,
  bearer,
  createBusiness,
  registerUser,
  resetData,
  setupTestApp,
} from "../helpers/api.js";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADUlEQVQImWNgYGBgAAAABQABh6FO1AAAAABJRU5ErkJggg==",
  "base64"
);

const savedPath = (url) =>
  path.join(process.env.UPLOADS_DIR, url.replace(/^\/images\//, "images/"));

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
  admin = await registerUser(app, { phone: "3355570001", first: "Admin" });
  other = await registerUser(app, { phone: "3355570002", first: "Otro" });
  business = await createBusiness(pool, { name: "Fonda del menú" });
  await pool.query(
    "INSERT INTO business_members (user_id, business_id, role) VALUES ($1, $2, 'admin')",
    [admin.uid, business.id]
  );
});

const uploadMenu = (files = 1, token = admin.token) => {
  let req = request(app)
    .post(`/api/admin/businesses/${business.id}/menu`)
    .set(bearer(token));
  for (let index = 0; index < files; index += 1) {
    req = req.attach("images", PNG, {
      filename: `menu-${index + 1}.png`,
      contentType: "image/png",
    });
  }
  return req;
};

describe("menú del negocio", () => {
  it("permite al admin subir varias páginas y las expone en el storefront", async () => {
    const uploaded = await uploadMenu(2);
    expect(uploaded.status).toBe(201);
    expect(uploaded.body).toHaveLength(2);
    expect(uploaded.body[0].position).toBe(0);
    expect(uploaded.body[1].position).toBe(1);

    const list = await http
      .get(`/api/admin/businesses/${business.id}/menu`)
      .set(bearer(admin.token));
    expect(list.status).toBe(200);
    expect(list.body.map((image) => image.id)).toEqual(uploaded.body.map((image) => image.id));

    const storefront = await http.get(`/api/businesses/${business.slug}`);
    expect(storefront.status).toBe(200);
    expect(storefront.body.business.menu_images).toHaveLength(2);
    expect(storefront.body.business.menu_images[0].image).toBe(uploaded.body[0].image);
  });

  it("reordena, elimina páginas y borra el archivo físico", async () => {
    const uploaded = await uploadMenu(2);
    const [first, second] = uploaded.body;
    const secondFile = savedPath(second.image);
    expect(fs.existsSync(secondFile)).toBe(true);

    const reordered = await http
      .put(`/api/admin/businesses/${business.id}/menu/order`)
      .set(bearer(admin.token))
      .send({ image_ids: [second.id, first.id] });
    expect(reordered.status).toBe(200);
    expect(reordered.body.map((image) => image.id)).toEqual([second.id, first.id]);

    const storefront = await http.get(`/api/businesses/${business.slug}`);
    expect(storefront.body.business.menu_images.map((image) => image.id)).toEqual([
      second.id,
      first.id,
    ]);

    const removed = await http
      .delete(`/api/admin/businesses/${business.id}/menu/${second.id}`)
      .set(bearer(admin.token));
    expect(removed.status).toBe(200);
    expect(removed.body).toHaveLength(1);
    expect(removed.body[0].id).toBe(first.id);
    expect(fs.existsSync(secondFile)).toBe(false);

    const rows = await all(pool, "SELECT id FROM business_menu_images WHERE business_id = $1", [
      business.id,
    ]);
    expect(rows).toHaveLength(1);
  });

  it("rechaza usuarios ajenos y negocios sin acceso", async () => {
    const denied = await uploadMenu(1, other.token);
    expect(denied.status).toBe(403);

    const missing = await http
      .get("/api/admin/businesses/999999/menu")
      .set(bearer(admin.token));
    expect(missing.status).toBe(403);
  });

  it("limita el menú a 20 páginas", async () => {
    const values = Array.from({ length: 20 }, (_, index) => [business.id, `/images/x/${index}.webp`, index]);
    const placeholders = values
      .map((_, index) => `($${index * 3 + 1}, $${index * 3 + 2}, $${index * 3 + 3})`)
      .join(", ");
    await pool.query(
      `INSERT INTO business_menu_images (business_id, image, position) VALUES ${placeholders}`,
      values.flat()
    );

    const result = await uploadMenu(1);
    expect(result.status).toBe(400);
    expect(result.body.error).toMatch(/20 páginas/);
  });
});
