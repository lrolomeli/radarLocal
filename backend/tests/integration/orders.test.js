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
let business;
let product;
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
  customer = await registerUser(app, { phone: "3322220001", first: "Cliente" });
  business = await createBusiness(pool, { maxKm: 5 });
  product = await createProduct(pool, business.id, { price: 5 });
  address = await createAddress(pool, customer.uid);
});

const orderPayload = (overrides = {}) => ({
  business_id: business.id,
  address_id: address.id,
  items: [{ product_id: product.id, quantity: 1 }],
  current_latitude: address.latitude,
  current_longitude: address.longitude,
  ...overrides,
});

describe("orders", () => {
  it("exige autenticación", async () => {
    expect((await http.post("/api/orders", orderPayload())).status).toBe(401);
  });

  it("cotiza el envío solo por distancia", async () => {
    const res = await http
      .post("/api/orders/quote", orderPayload({ items: [{ product_id: product.id, quantity: 8 }] }))
      .set(bearer(customer.token));

    expect(res.status).toBe(200);
    expect(res.body.subtotal).toBe(40);
    // Distancia por defecto del helper ≈ 814 m → ceil(814/100) × 4 = 36 (no depende de la cantidad).
    expect(res.body.delivery_fee).toBe(36);
    expect(res.body.total).toBe(76);
    expect(res.body.items_count).toBe(8);
    expect(res.body.distance_km).toBeGreaterThan(0);
  });

  it("no cobra envío por cantidad ni por unidad (solo distancia)", async () => {
    const one = await http
      .post("/api/orders/quote", orderPayload({ items: [{ product_id: product.id, quantity: 1 }] }))
      .set(bearer(customer.token));
    const many = await http
      .post("/api/orders/quote", orderPayload({ items: [{ product_id: product.id, quantity: 7 }] }))
      .set(bearer(customer.token));

    expect(one.body.delivery_fee).toBe(36);
    expect(many.body.delivery_fee).toBe(36);

    const kg = await createProduct(pool, business.id, { name: "Pechuga", price: 27, unit: "kg" });
    const kilos = await http
      .post("/api/orders/quote", orderPayload({ items: [{ product_id: kg.id, quantity: 2 }] }))
      .set(bearer(customer.token));

    expect(kilos.body.delivery_fee).toBe(36);
  });

  it("crea la orden pendiente con número legible y totales del servidor", async () => {
    const res = await http
      .post("/api/orders", {
        ...orderPayload({
          items: [{ product_id: product.id, quantity: 8, note: "sin bolsa" }],
        }),
        subtotal: 1,
        delivery_fee: 0,
        total: 1,
      })
      .set(bearer(customer.token));

    expect(res.status).toBe(201);
    expect(res.body.status).toBe("pending");
    expect(res.body.order_number).toMatch(/^AYT-\d{6}$/);
    expect(res.body.subtotal).toBe(40);
    expect(res.body.delivery_fee).toBe(36);
    expect(res.body.total).toBe(40 + 36);
    expect(res.body.payment_method).toBe("cash");
    expect(res.body.items[0].note).toBe("sin bolsa");
    expect(res.body.business.slug).toBe(business.slug);
  });

  it("ignora precios enviados por el cliente", async () => {
    const res = await http
      .post("/api/orders", orderPayload({ items: [{ product_id: product.id, quantity: 2, price: 0.01 }] }))
      .set(bearer(customer.token));

    expect(res.body.subtotal).toBe(10);
    expect(res.body.items[0].price).toBe(5);
  });

  it("rechaza direcciones fuera del rango de entrega", async () => {
    const far = await createAddress(pool, customer.uid, { lat: 20.75, lng: -103.4 });

    const res = await http
      .post("/api/orders", orderPayload({ address_id: far.id }))
      .set(bearer(customer.token));

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("delivery_out_of_range");
    expect(res.body.error).toContain("Tu ubicación supera la distancia de reparto");
  });

  it("rechaza direcciones sin ubicación", async () => {
    const noPin = await pool.query(
      `INSERT INTO addresses (user_id, label, street, ext_num, city, is_active)
       VALUES ($1, 'Sin pin', 'Calle', '1', 'GDL', false) RETURNING *`,
      [customer.uid]
    );

    const res = await http
      .post("/api/orders", orderPayload({ address_id: noPin.rows[0].id }))
      .set(bearer(customer.token));

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("address_without_location");
  });

  it("rechaza el pedido si el cliente no está en su dirección de entrega", async () => {
    const res = await http
      .post("/api/orders", orderPayload({ current_latitude: 20.75, current_longitude: -103.4 }))
      .set(bearer(customer.token));

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("location_mismatch");
  });

  it("rechaza el pedido sin ubicación actual", async () => {
    const res = await http
      .post(
        "/api/orders",
        orderPayload({ current_latitude: undefined, current_longitude: undefined })
      )
      .set(bearer(customer.token));

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("current_location_required");
  });

  it("tolera la precisión del GPS dentro del radio de 100 m", async () => {
    // ~111 m al norte de la dirección con precisión de 50 m → permitido (111 − 50 ≤ 100).
    const res = await http
      .post(
        "/api/orders",
        orderPayload({
          current_latitude: Number(address.latitude) + 0.001,
          current_longitude: address.longitude,
          current_accuracy: 50,
        })
      )
      .set(bearer(customer.token));

    expect(res.status).toBe(201);
  });

  it("expone el radio de proximidad en el quote", async () => {
    const res = await http
      .post("/api/orders/quote", orderPayload())
      .set(bearer(customer.token));

    expect(res.body.proximity_radius_m).toBe(100);
  });

  it("bloquea el pedido con la tienda pausada, pero la deja visible", async () => {
    await pool.query("UPDATE businesses SET orders_paused = true WHERE id = $1", [business.id]);

    const quote = await http
      .post("/api/orders/quote", orderPayload())
      .set(bearer(customer.token));
    expect(quote.status).toBe(403);
    expect(quote.body.code).toBe("orders_paused");

    const created = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));
    expect(created.status).toBe(403);
    expect(created.body.code).toBe("orders_paused");

    const storefront = await http.get(`/api/businesses/${business.slug}`);
    expect(storefront.status).toBe(200);
    expect(storefront.body.business.orders_paused).toBe(true);
    expect(storefront.body.business.is_open).toBe(false);
  });

  it("permite pedir de nuevo al reactivar la tienda", async () => {
    await pool.query("UPDATE businesses SET orders_paused = true WHERE id = $1", [business.id]);
    await pool.query("UPDATE businesses SET orders_paused = false WHERE id = $1", [business.id]);

    const res = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));

    expect(res.status).toBe(201);
  });

  it("rechaza el carrito vacío y cantidades inválidas", async () => {
    const empty = await http.post("/api/orders", orderPayload({ items: [] })).set(bearer(customer.token));
    expect(empty.status).toBe(400);
    expect(empty.body.code).toBe("empty_cart");

    const zero = await http
      .post("/api/orders", orderPayload({ items: [{ product_id: product.id, quantity: 0 }] }))
      .set(bearer(customer.token));
    expect(zero.status).toBe(400);
    expect(zero.body.code).toBe("invalid_quantity");
  });

  it("rechaza pedidos que superan el máximo de artículos", async () => {
    await pool.query(
      `INSERT INTO settings (key, value) VALUES ('order_max_items','5')
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`
    );

    const over = await http
      .post("/api/orders", orderPayload({ items: [{ product_id: product.id, quantity: 6 }] }))
      .set(bearer(customer.token));
    expect(over.status).toBe(400);
    expect(over.body.code).toBe("too_many_items");

    const atLimit = await http
      .post("/api/orders/quote", orderPayload({ items: [{ product_id: product.id, quantity: 5 }] }))
      .set(bearer(customer.token));
    expect(atLimit.status).toBe(200);
  });

  it("rechaza productos agotados o de otro negocio", async () => {
    const other = await createBusiness(pool, { name: "Otro" });
    const foreign = await createProduct(pool, other.id, { name: "Ajeno", price: 9 });

    const res = await http
      .post("/api/orders", orderPayload({ items: [{ product_id: foreign.id, quantity: 1 }] }))
      .set(bearer(customer.token));
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("product_unavailable");

    await pool.query("UPDATE products SET available = false WHERE id = $1", [product.id]);
    const soldOut = await http
      .post("/api/orders", orderPayload({ items: [{ product_id: product.id, quantity: 1 }] }))
      .set(bearer(customer.token));
    expect(soldOut.status).toBe(400);
    expect(soldOut.body.code).toBe("product_unavailable");
  });

  it("no descuenta stock en productos sin control de inventario", async () => {
    const created = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));

    expect(created.status).toBe(201);
    const { rows } = await pool.query("SELECT stock FROM products WHERE id = $1", [product.id]);
    expect(rows[0].stock).toBeNull();
  });

  it("descuenta stock al crear y lo repone al cancelar", async () => {
    await pool.query("UPDATE products SET stock = 10 WHERE id = $1", [product.id]);

    const created = await http
      .post("/api/orders", orderPayload({ items: [{ product_id: product.id, quantity: 3 }] }))
      .set(bearer(customer.token));
    expect(created.status).toBe(201);

    let { rows } = await pool.query("SELECT stock FROM products WHERE id = $1", [product.id]);
    expect(Number(rows[0].stock)).toBe(7);

    const cancelled = await http
      .post(`/api/orders/${created.body.id}/cancel`)
      .set(bearer(customer.token));
    expect(cancelled.status).toBe(200);

    ({ rows } = await pool.query("SELECT stock FROM products WHERE id = $1", [product.id]));
    expect(Number(rows[0].stock)).toBe(10);
  });

  it("rechaza cantidades mayores al stock disponible", async () => {
    await pool.query("UPDATE products SET stock = 2 WHERE id = $1", [product.id]);

    const res = await http
      .post("/api/orders", orderPayload({ items: [{ product_id: product.id, quantity: 3 }] }))
      .set(bearer(customer.token));

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("insufficient_stock");
  });

  it("ajusta el stock al modificar un pedido pendiente", async () => {
    await pool.query("UPDATE products SET stock = 10 WHERE id = $1", [product.id]);

    const created = await http
      .post("/api/orders", orderPayload({ items: [{ product_id: product.id, quantity: 2 }] }))
      .set(bearer(customer.token));
    let { rows } = await pool.query("SELECT stock FROM products WHERE id = $1", [product.id]);
    expect(Number(rows[0].stock)).toBe(8);

    const modified = await http
      .put(`/api/orders/${created.body.id}`, { items: [{ product_id: product.id, quantity: 5 }] })
      .set(bearer(customer.token));
    expect(modified.status).toBe(200);

    ({ rows } = await pool.query("SELECT stock FROM products WHERE id = $1", [product.id]));
    expect(Number(rows[0].stock)).toBe(5);
  });

  it("lista y permite modificar mientras está pendiente", async () => {
    const created = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));
    const orderId = created.body.id;

    const mine = await http.get("/api/orders/mine").set(bearer(customer.token));
    expect(mine.status).toBe(200);
    expect(mine.body).toHaveLength(1);
    expect(mine.body[0].items).toHaveLength(1);
    expect(mine.body[0].business_name).toBe(business.name);

    const modified = await http
      .put(`/api/orders/${orderId}`, { items: [{ product_id: product.id, quantity: 8 }] })
      .set(bearer(customer.token));
    expect(modified.status).toBe(200);
    expect(modified.body.items_count).toBe(8);
    expect(modified.body.delivery_fee).toBe(36);
    expect(modified.body.total).toBe(40 + 36);
  });

  it("impide modificar o cancelar órdenes ajenas", async () => {
    const created = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));
    const intruder = await registerUser(app, { phone: "3322220002", first: "Ajeno" });

    expect((await http.get(`/api/orders/${created.body.id}`).set(bearer(intruder.token))).status).toBe(403);
    expect(
      (await http.put(`/api/orders/${created.body.id}`, { items: [] }).set(bearer(intruder.token))).status
    ).toBe(403);
    expect((await http.post(`/api/orders/${created.body.id}/cancel`).set(bearer(intruder.token))).status).toBe(403);
  });

  it("cancela una orden pendiente y no dos veces", async () => {
    const created = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));

    const cancelled = await http.post(`/api/orders/${created.body.id}/cancel`).set(bearer(customer.token));
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe("cancelled");

    const again = await http.post(`/api/orders/${created.body.id}/cancel`).set(bearer(customer.token));
    expect(again.status).toBe(409);
    expect(again.body.code).toBe("already_cancelled");
  });

  it("bloquea pedidos que superan el límite de reputación", async () => {
    const many = await http
      .post("/api/orders/quote", orderPayload({ items: [{ product_id: product.id, quantity: 30 }] }))
      .set(bearer(customer.token));

    expect(many.status).toBe(403);
    expect(many.body.code).toBe("reputation_limit");
    expect(many.body.error).toContain("límite de compra");
  });

  it("expone la reputación y su límite en el quote", async () => {
    const res = await http
      .post("/api/orders/quote", orderPayload())
      .set(bearer(customer.token));

    expect(res.body.reputation).toEqual({
      points: 0,
      level: 0,
      limit: 125,
      outstanding: 0,
      available: 125,
    });
  });

  it("bloquea cuando el saldo pendiente acumulado supera el límite", async () => {
    const first = await http
      .post("/api/orders", orderPayload({ items: [{ product_id: product.id, quantity: 10 }] }))
      .set(bearer(customer.token));
    expect(first.status).toBe(201);
    expect(first.body.subtotal).toBe(50);

    const over = await http
      .post("/api/orders/quote", orderPayload({ items: [{ product_id: product.id, quantity: 16 }] }))
      .set(bearer(customer.token));
    expect(over.status).toBe(403);
    expect(over.body.code).toBe("reputation_limit");

    const fits = await http
      .post("/api/orders/quote", orderPayload({ items: [{ product_id: product.id, quantity: 15 }] }))
      .set(bearer(customer.token));
    expect(fits.status).toBe(200);
    expect(fits.body.reputation.outstanding).toBe(50);
    expect(fits.body.reputation.available).toBe(75);
  });

  it("no cuenta el pedido modificado dos veces al validar el saldo", async () => {
    const created = await http
      .post("/api/orders", orderPayload({ items: [{ product_id: product.id, quantity: 20 }] }))
      .set(bearer(customer.token));
    expect(created.body.subtotal).toBe(100);

    const updated = await http
      .put(`/api/orders/${created.body.id}`, { items: [{ product_id: product.id, quantity: 25 }] })
      .set(bearer(customer.token));
    expect(updated.status).toBe(200);
    expect(updated.body.subtotal).toBe(125);
  });

  it("no suma pedidos cancelados ni entregados al saldo pendiente", async () => {
    const cancelled = await http
      .post("/api/orders", orderPayload({ items: [{ product_id: product.id, quantity: 20 }] }))
      .set(bearer(customer.token));
    await http.post(`/api/orders/${cancelled.body.id}/cancel`).set(bearer(customer.token));

    const delivered = await http
      .post("/api/orders", orderPayload({ items: [{ product_id: product.id, quantity: 20 }] }))
      .set(bearer(customer.token));
    await pool.query("UPDATE orders SET status = 'delivered' WHERE id = $1", [delivered.body.id]);

    const res = await http
      .post("/api/orders/quote", orderPayload({ items: [{ product_id: product.id, quantity: 25 }] }))
      .set(bearer(customer.token));
    expect(res.status).toBe(200);
    expect(res.body.reputation.outstanding).toBe(0);
  });

  it("omite el límite de reputación en negocios exentos (autorizados por super admin)", async () => {
    const exemptBusiness = await createBusiness(pool, { name: "Exento", maxKm: 5, reputationExempt: true });
    const exemptProduct = await createProduct(pool, exemptBusiness.id, { price: 5 });

    const quote = await http
      .post("/api/orders/quote", {
        business_id: exemptBusiness.id,
        address_id: address.id,
        items: [{ product_id: exemptProduct.id, quantity: 30 }],
      })
      .set(bearer(customer.token));

    expect(quote.status).toBe(200);
    expect(quote.body.subtotal).toBe(150);
    expect(quote.body.reputation_exempt).toBe(true);

    const created = await http
      .post("/api/orders", {
        business_id: exemptBusiness.id,
        address_id: address.id,
        items: [{ product_id: exemptProduct.id, quantity: 30 }],
        current_latitude: address.latitude,
        current_longitude: address.longitude,
      })
      .set(bearer(customer.token));

    expect(created.status).toBe(201);
    expect(created.body.subtotal).toBe(150);
  });

  it("notifica al cliente por correo al crear la orden", async () => {
    const created = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));

    const { rows } = await pool.query(
      "SELECT channel, recipient, recipient_role, status FROM notifications WHERE order_id = $1",
      [created.body.id]
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].channel).toBe("email");
    expect(rows[0].recipient_role).toBe("customer");
    expect(rows[0].recipient).toBeTruthy();
    expect(rows[0].status).not.toBe("error");
  });

  it("avisa a los admins del negocio (email + WhatsApp) y al super admin (WhatsApp)", async () => {
    const superAdmin = await registerUser(app, { phone: "3322220009", first: "Super" });
    await makeSuperAdmin(pool, superAdmin.uid);
    const businessAdmin = await registerUser(app, { phone: "3322220010", first: "Admin" });
    await pool.query(
      "INSERT INTO business_members (user_id, business_id, role) VALUES ($1, $2, 'admin')",
      [businessAdmin.uid, business.id]
    );

    const created = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));

    const { rows } = await pool.query(
      "SELECT channel, recipient_role, status FROM notifications WHERE order_id = $1",
      [created.body.id]
    );
    expect(rows).toHaveLength(4);
    const channelsFor = (role) =>
      rows.filter((row) => row.recipient_role === role).map((row) => row.channel).sort();
    expect(channelsFor("customer")).toEqual(["email"]);
    expect(channelsFor("super")).toEqual(["whatsapp"]);
    expect(channelsFor("business")).toEqual(["email", "whatsapp"]);
    expect(rows.every((row) => row.status !== "error")).toBe(true);
  });

  it("expone el teléfono del repartidor al cliente solo mientras el pedido está en curso", async () => {
    const created = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));
    const orderId = created.body.id;

    const driver = await registerUser(app, { phone: "3322220003", first: "Repa" });
    await createDriver(pool, driver.uid);

    const pending = await http.get(`/api/orders/${orderId}`).set(bearer(customer.token));
    expect(pending.body.driver_phone).toBeUndefined();

    await http.post(`/api/driver/orders/${orderId}/accept`).set(bearer(driver.token));

    const accepted = await http.get(`/api/orders/${orderId}`).set(bearer(customer.token));
    expect(accepted.body.status).toBe("accepted");
    expect(accepted.body.driver_first_name).toBe("Repa");
    expect(accepted.body.driver_phone).toBe("3322220003");

    const mine = await http.get("/api/orders/mine").set(bearer(customer.token));
    expect(mine.body[0].driver_phone).toBe("3322220003");

    await http.post(`/api/driver/orders/${orderId}/at-store`).set(bearer(driver.token));
    await http.post(`/api/driver/orders/${orderId}/on-the-way`).set(bearer(driver.token));
    await http.post(`/api/driver/orders/${orderId}/arrived`).set(bearer(driver.token));
    await http
      .post(`/api/driver/orders/${orderId}/delivered`)
      .set(bearer(driver.token))
      .send({ code: created.body.delivery_code });

    const delivered = await http.get(`/api/orders/${orderId}`).set(bearer(customer.token));
    expect(delivered.body.status).toBe("delivered");
    expect(delivered.body.driver_phone).toBeUndefined();
  });
});

describe("comisión de servicio", () => {
  beforeEach(async () => {
    await pool.query(
      `INSERT INTO settings (key, value) VALUES ('commission_rate','10')
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`
    );
  });

  it("cotiza a precio base con línea de servicio redondeada", async () => {
    // price 5 × 8 = 40 base; servicio ceil(40 × 0.10) = 4; envío (distancia) 36; total 80.
    const res = await http
      .post("/api/orders/quote", orderPayload({ items: [{ product_id: product.id, quantity: 8 }] }))
      .set(bearer(customer.token));

    expect(res.status).toBe(200);
    expect(res.body.items[0].price).toBe(5);
    expect(res.body.subtotal).toBe(40);
    expect(res.body.commission_amount).toBe(4);
    expect(res.body.delivery_fee).toBe(36);
    expect(res.body.total).toBe(80);
  });

  it("redondea la comisión hacia arriba sin decimales", async () => {
    // price 5 × 3 = 15 base; servicio ceil(1.5) = 2; envío (distancia) 36.
    const res = await http
      .post("/api/orders/quote", orderPayload({ items: [{ product_id: product.id, quantity: 3 }] }))
      .set(bearer(customer.token));

    expect(res.body.subtotal).toBe(15);
    expect(res.body.commission_amount).toBe(2);
  });

  it("persiste la comisión y la base de reputación sobre el subtotal", async () => {
    const res = await http
      .post("/api/orders", orderPayload({ items: [{ product_id: product.id, quantity: 8 }] }))
      .set(bearer(customer.token));

    expect(res.status).toBe(201);
    expect(res.body.pricing_mode).toBe("order_service");
    expect(res.body.subtotal).toBe(40);
    expect(res.body.commission_amount).toBe(4);
    expect(res.body.total).toBe(80);
    expect(res.body.reputation_amount).toBe(40);
  });
});
