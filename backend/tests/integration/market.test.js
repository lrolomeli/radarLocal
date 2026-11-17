import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  api,
  bearer,
  createBusiness,
  registerUser,
  resetData,
  setupTestApp,
} from "../helpers/api.js";

let app;
let pool;
let http;
let business;

const makeVerified = (uid) =>
  pool.query("UPDATE users SET created_at = now() - interval '8 days' WHERE uid = $1", [uid]);

const purchasePayload = (overrides = {}) => ({
  business_id: business.id,
  product_name: "Coca-Cola 600 ml",
  price: 10,
  category: "bebidas",
  purchased_at: new Date().toISOString(),
  ...overrides,
});

beforeAll(async () => {
  const setup = await setupTestApp();
  app = setup.app;
  pool = setup.pool;
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  business = await createBusiness(pool, { name: "Tiendita Doña Mary", category: "abarrotes" });
  await pool.query(
    "UPDATE businesses SET latitude = 20.6597, longitude = -103.3496, neighborhood = 'Centro' WHERE id = $1",
    [business.id]
  );
});

describe("market v1", () => {
  it("expone las categorías", async () => {
    const res = await http.get("/api/market/categories");
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(10);
  });

  it("registra una compra con perfil verificado", async () => {
    const user = await registerUser(app, { phone: "3340000001" });
    await makeVerified(user.uid);

    const res = await http
      .post("/api/market/purchases")
      .set(bearer(user.token))
      .send(purchasePayload());

    expect(res.status).toBe(201);
    expect(res.body.data).toEqual(
      expect.objectContaining({
        product_name: "Coca-Cola 600 ml",
        price: 10,
        category: "bebidas",
        business: expect.objectContaining({ id: business.id, name: "Tiendita Doña Mary" }),
        user: expect.objectContaining({ name: "Test User" }),
      })
    );

    const { rows } = await pool.query(
      "SELECT product_key FROM market_purchases WHERE id = $1",
      [res.body.data.id]
    );
    expect(rows[0].product_key).toBe("coca cola 600 ml");
  });

  it("bloquea cuentas nuevas", async () => {
    const user = await registerUser(app, { phone: "3340000002" });
    const res = await http
      .post("/api/market/purchases")
      .set(bearer(user.token))
      .send(purchasePayload());

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("account_too_new");
  });

  it("bloquea perfiles incompletos", async () => {
    const user = await registerUser(app, { phone: "3340000003" });
    await makeVerified(user.uid);
    await pool.query("UPDATE users SET first_name = '' WHERE uid = $1", [user.uid]);

    const res = await http
      .post("/api/market/purchases")
      .set(bearer(user.token))
      .send(purchasePayload());
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("profile_incomplete");
  });

  it("bloquea cuentas sin teléfono verificado", async () => {
    const user = await registerUser(app, { phone: "3340000004" });
    await makeVerified(user.uid);
    await pool.query("UPDATE users SET phone_verified = false WHERE uid = $1", [user.uid]);

    const res = await http
      .post("/api/market/purchases")
      .set(bearer(user.token))
      .send(purchasePayload());
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("phone_not_verified");
  });

  it("bloquea cuentas con strikes", async () => {
    const user = await registerUser(app, { phone: "3340000005" });
    await makeVerified(user.uid);
    await pool.query("UPDATE users SET strikes = 1 WHERE uid = $1", [user.uid]);

    const res = await http
      .post("/api/market/purchases")
      .set(bearer(user.token))
      .send(purchasePayload());
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("account_strikes");
  });

  it("rechaza negocios inexistentes, precios inválidos y fechas futuras", async () => {
    const user = await registerUser(app, { phone: "3340000006" });
    await makeVerified(user.uid);

    const missing = await http
      .post("/api/market/purchases")
      .set(bearer(user.token))
      .send(purchasePayload({ business_id: 999999 }));
    expect(missing.status).toBe(404);

    const badPrice = await http
      .post("/api/market/purchases")
      .set(bearer(user.token))
      .send(purchasePayload({ price: 0 }));
    expect(badPrice.status).toBe(400);

    const future = await http
      .post("/api/market/purchases")
      .set(bearer(user.token))
      .send(
        purchasePayload({
          purchased_at: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
        })
      );
    expect(future.status).toBe(400);
  });

  it("bloquea compras duplicadas del mismo día", async () => {
    const user = await registerUser(app, { phone: "3340000007" });
    await makeVerified(user.uid);

    const first = await http
      .post("/api/market/purchases")
      .set(bearer(user.token))
      .send(purchasePayload());
    expect(first.status).toBe(201);

    const second = await http
      .post("/api/market/purchases")
      .set(bearer(user.token))
      .send(purchasePayload());
    expect(second.status).toBe(409);
    expect(second.body.code).toBe("duplicate_purchase");
  });

  it("respeta el límite diario de 20 registros", async () => {
    const user = await registerUser(app, { phone: "3340000008" });
    await makeVerified(user.uid);

    for (let i = 0; i < 20; i += 1) {
      await pool.query(
        `INSERT INTO market_purchases (user_id, business_id, product_name, product_key, price)
         VALUES ($1, $2, $3, $4, $5)`,
        [user.uid, business.id, `Producto ${i}`, `producto ${i}`, 10 + i]
      );
    }

    const res = await http
      .post("/api/market/purchases")
      .set(bearer(user.token))
      .send(purchasePayload({ product_name: "Producto nuevo", price: 99 }));
    expect(res.status).toBe(429);
    expect(res.body.code).toBe("daily_limit");
  });

  it("devuelve feed, historial, compras del negocio, estadísticas y autocompletado", async () => {
    const user = await registerUser(app, { phone: "3340000009" });
    await makeVerified(user.uid);

    await http
      .post("/api/market/purchases")
      .set(bearer(user.token))
      .send(purchasePayload());
    await http
      .post("/api/market/purchases")
      .set(bearer(user.token))
      .send(purchasePayload({ product_name: "Leche Lala 1 L", price: 26, category: "lacteos" }));

    const feed = await http.get("/api/market/purchases");
    expect(feed.status).toBe(200);
    expect(feed.body.data).toHaveLength(2);

    const mine = await http.get("/api/market/purchases/me").set(bearer(user.token));
    expect(mine.status).toBe(200);
    expect(mine.body.data).toHaveLength(2);
    expect(mine.body.data[0].user).toEqual(expect.objectContaining({ name: "Test User" }));

    const stats = await http.get(`/api/market/businesses/${business.id}/stats`);
    expect(stats.status).toBe(200);
    expect(stats.body.data).toEqual(
      expect.objectContaining({ purchases_count: 2, contributors_count: 1 })
    );
    expect(stats.body.data.last_purchase_at).toBeTruthy();

    const businessPurchases = await http.get(
      `/api/market/businesses/${business.id}/purchases`
    );
    expect(businessPurchases.status).toBe(200);
    expect(businessPurchases.body.data).toHaveLength(2);

    const suggest = await http.get("/api/market/products/suggest?q=coca");
    expect(suggest.status).toBe(200);
    expect(suggest.body.data[0]).toEqual(
      expect.objectContaining({ product_key: "coca cola 600 ml", name: "Coca-Cola 600 ml", count: 1 })
    );

    const search = await http.get("/api/market/businesses?q=Tiendita");
    expect(search.status).toBe(200);
    expect(search.body.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: business.id })])
    );
  });

  it("respeta el anonimato y filtra registros ocultos del feed", async () => {
    const user = await registerUser(app, { phone: "3340000010" });
    await makeVerified(user.uid);

    const anonymous = await http
      .post("/api/market/purchases")
      .set(bearer(user.token))
      .send(purchasePayload({ is_anonymous: true }));
    expect(anonymous.status).toBe(201);
    expect(anonymous.body.data.user).toBeNull();

    const hidden = await http
      .post("/api/market/purchases")
      .set(bearer(user.token))
      .send(purchasePayload({ product_name: "Pan Bimbo", price: 45 }));
    await pool.query("UPDATE market_purchases SET status = 'hidden' WHERE id = $1", [
      hidden.body.data.id,
    ]);

    const feed = await http.get("/api/market/purchases");
    expect(feed.body.data.map((row) => row.id)).not.toContain(hidden.body.data.id);

    const mine = await http.get("/api/market/purchases/me").set(bearer(user.token));
    expect(mine.body.data.map((row) => row.id)).toContain(hidden.body.data.id);
  });

  it("permite reportar un registro", async () => {
    const user = await registerUser(app, { phone: "3340000011" });
    await makeVerified(user.uid);

    const created = await http
      .post("/api/market/purchases")
      .set(bearer(user.token))
      .send(purchasePayload());

    const report = await http
      .post(`/api/market/purchases/${created.body.data.id}/report`)
      .set(bearer(user.token))
      .send({ reason: "El precio no coincide" });
    expect(report.status).toBe(201);
    expect(report.body.data.reason).toBe("El precio no coincide");

    const { rows } = await pool.query(
      "SELECT COUNT(*)::int AS count FROM market_purchase_reports WHERE purchase_id = $1",
      [created.body.data.id]
    );
    expect(rows[0].count).toBe(1);

    const missing = await http
      .post("/api/market/purchases/999999/report")
      .set(bearer(user.token))
      .send({ reason: "No existe" });
    expect(missing.status).toBe(404);
  });
});
