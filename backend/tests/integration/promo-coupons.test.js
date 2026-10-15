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

const setSetting = (key, value) =>
  pool.query(
    `INSERT INTO settings (key, value) VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [key, String(value)]
  );

const createCoupon = async (overrides = {}) => {
  const { rows } = await pool.query(
    `INSERT INTO coupons (code, description, business_id, active, expires_at)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [
      overrides.code || `AYT-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      overrides.description || "Envío gratis",
      overrides.business_id ?? null,
      overrides.active !== false,
      overrides.expires_at ?? null,
    ]
  );
  return rows[0];
};

const orderPayload = (overrides = {}) => ({
  business_id: business.id,
  address_id: address.id,
  items: [{ product_id: product.id, quantity: 8 }],
  current_latitude: address.latitude,
  current_longitude: address.longitude,
  ...overrides,
});

async function deliver(order, driverToken) {
  await http.post(`/api/driver/orders/${order.id}/accept`).set(bearer(driverToken));
  await http.post(`/api/driver/orders/${order.id}/at-store`).set(bearer(driverToken));
  await http.post(`/api/driver/orders/${order.id}/on-the-way`).set(bearer(driverToken));
  await http.post(`/api/driver/orders/${order.id}/arrived`).set(bearer(driverToken));
  return http
    .post(`/api/driver/orders/${order.id}/delivered`)
    .set(bearer(driverToken))
    .send({ code: order.delivery_code });
}

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  await setSetting("commission_rate", 10);
  customer = await registerUser(app, { phone: "3323330001", first: "Cliente" });
  business = await createBusiness(pool, { maxKm: 5 });
  product = await createProduct(pool, business.id, { price: 5 });
  address = await createAddress(pool, customer.uid);
});

describe("cupón de bienvenida", () => {
  const findCoupon = async (token, code) => {
    const mine = await http.get("/api/coupons/mine").set(bearer(token));
    return mine.body.find((coupon) => coupon.code === code);
  };

  it("se otorga al registrarse y aparece disponible", async () => {
    const welcome = await findCoupon(customer.token, "AYT-BIENVENIDA");
    expect(welcome).toBeTruthy();
    expect(welcome.status).toBe("available");
    expect(welcome.covers_service).toBe(true);
  });

  it("aplica envío y servicio gratis (total = subtotal)", async () => {
    const welcome = await findCoupon(customer.token, "AYT-BIENVENIDA");
    const discount = { kind: "coupon", redemption_id: welcome.id };

    const quote = await http
      .post("/api/orders/quote", orderPayload({ discount }))
      .set(bearer(customer.token));
    expect(quote.status).toBe(200);
    expect(quote.body.discount_kind).toBe("coupon");
    expect(quote.body.discount_amount).toBe(quote.body.commission_amount + quote.body.delivery_fee);
    expect(quote.body.total).toBe(quote.body.subtotal);

    const created = await http
      .post("/api/orders", orderPayload({ discount }))
      .set(bearer(customer.token));
    expect(created.status).toBe(201);
    expect(created.body.total).toBe(created.body.subtotal);
  });

  it("se consume al usarlo", async () => {
    const welcome = await findCoupon(customer.token, "AYT-BIENVENIDA");
    const discount = { kind: "coupon", redemption_id: welcome.id };
    await http.post("/api/orders", orderPayload({ discount })).set(bearer(customer.token));

    const after = await findCoupon(customer.token, "AYT-BIENVENIDA");
    expect(after.status).toBe("used");

    const second = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));
    expect(second.body.discount_amount).toBe(0);
  });

  it("se restaura al cancelar el pedido", async () => {
    const welcome = await findCoupon(customer.token, "AYT-BIENVENIDA");
    const discount = { kind: "coupon", redemption_id: welcome.id };
    const created = await http
      .post("/api/orders", orderPayload({ discount }))
      .set(bearer(customer.token));
    await http.post(`/api/orders/${created.body.id}/cancel`).set(bearer(customer.token));

    const restored = await findCoupon(customer.token, "AYT-BIENVENIDA");
    expect(restored.status).toBe("available");
  });

  it("no se canjea por código", async () => {
    const res = await http
      .post("/api/coupons/redeem", { code: "AYT-BIENVENIDA" })
      .set(bearer(customer.token));
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("coupon_not_redeemable");
  });

  it("deja de otorgarse si el cupón se desactiva", async () => {
    await pool.query("UPDATE coupons SET active = false WHERE code = 'AYT-BIENVENIDA'");
    const fresh = await registerUser(app, { phone: "3323330004", first: "Nuevo" });
    const mine = await http.get("/api/coupons/mine").set(bearer(fresh.token));
    expect(mine.body.some((coupon) => coupon.code === "AYT-BIENVENIDA")).toBe(false);
  });
});

describe("cupón de lealtad", () => {
  const deliverOrders = async (count) => {
    const driver = await registerUser(app, { phone: "3323330010", first: "RepaL" });
    await createDriver(pool, driver.uid);
    for (let i = 0; i < count; i += 1) {
      const created = await http.post("/api/orders", orderPayload()).set(bearer(customer.token));
      await deliver(created.body, driver.token);
    }
  };

  const loyaltyCoupons = async (token) => {
    const mine = await http.get("/api/coupons/mine").set(bearer(token));
    return mine.body.filter((coupon) => coupon.code === "AYT-LEALTAD");
  };

  it("se otorga cada N entregas y es solo envío", async () => {
    await setSetting("loyalty_coupon_orders", "2");
    await deliverOrders(2);

    const loyalty = await loyaltyCoupons(customer.token);
    expect(loyalty).toHaveLength(1);
    expect(loyalty[0].status).toBe("available");

    const discount = { kind: "coupon", redemption_id: loyalty[0].id };
    const quote = await http
      .post("/api/orders/quote", orderPayload({ discount }))
      .set(bearer(customer.token));
    expect(quote.body.discount_kind).toBe("coupon");
    expect(quote.body.discount_amount).toBe(quote.body.delivery_fee);
    expect(quote.body.total).toBe(quote.body.subtotal + quote.body.commission_amount);
  });

  it("acumula uno por cada múltiplo de N", async () => {
    await setSetting("loyalty_coupon_orders", "2");
    await deliverOrders(4);
    expect(await loyaltyCoupons(customer.token)).toHaveLength(2);
  });

  it("no se otorga si el cupón está inactivo", async () => {
    await setSetting("loyalty_coupon_orders", "1");
    await pool.query("UPDATE coupons SET active = false WHERE code = 'AYT-LEALTAD'");
    await deliverOrders(1);
    expect(await loyaltyCoupons(customer.token)).toHaveLength(0);
  });
});

describe("cupones de envío gratis", () => {
  it("canjea un código válido", async () => {
    const coupon = await createCoupon({ code: "AYT-VALIDO" });

    const redeemed = await http
      .post("/api/coupons/redeem", { code: "ayt-valido" })
      .set(bearer(customer.token));
    expect(redeemed.status).toBe(201);
    expect(redeemed.body.code).toBe(coupon.code);
    expect(redeemed.body.id).toBeTruthy();

    const mine = await http.get("/api/coupons/mine").set(bearer(customer.token));
    const redeemedCoupon = mine.body.find((row) => row.code === "AYT-VALIDO");
    expect(redeemedCoupon.status).toBe("available");
  });

  it("rechaza códigos inválidos, expirados y duplicados", async () => {
    const missing = await http
      .post("/api/coupons/redeem", { code: "AYT-NOEXISTE" })
      .set(bearer(customer.token));
    expect(missing.status).toBe(400);
    expect(missing.body.code).toBe("coupon_invalid");

    await createCoupon({ code: "AYT-EXPIRA", expires_at: new Date(Date.now() - 86400000) });
    const expired = await http
      .post("/api/coupons/redeem", { code: "AYT-EXPIRA" })
      .set(bearer(customer.token));
    expect(expired.status).toBe(400);
    expect(expired.body.code).toBe("coupon_expired");

    await createCoupon({ code: "AYT-DUPLICA" });
    await http.post("/api/coupons/redeem", { code: "AYT-DUPLICA" }).set(bearer(customer.token));
    const duplicate = await http
      .post("/api/coupons/redeem", { code: "AYT-DUPLICA" })
      .set(bearer(customer.token));
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe("coupon_already_redeemed");
  });

  it("aplica envío gratis en el pedido y persiste el descuento", async () => {
    await createCoupon({ code: "AYT-ENVIO" });
    const redeemed = await http
      .post("/api/coupons/redeem", { code: "AYT-ENVIO" })
      .set(bearer(customer.token));

    const discount = { kind: "coupon", redemption_id: redeemed.body.id };
    const quote = await http
      .post("/api/orders/quote", orderPayload({ discount }))
      .set(bearer(customer.token));

    expect(quote.status).toBe(200);
    expect(quote.body.discount_kind).toBe("coupon");
    expect(quote.body.discount_amount).toBe(quote.body.delivery_fee);
    expect(quote.body.total).toBe(quote.body.subtotal + quote.body.commission_amount);

    const created = await http
      .post("/api/orders", orderPayload({ discount }))
      .set(bearer(customer.token));
    expect(created.status).toBe(201);

    const mine = await http.get("/api/coupons/mine").set(bearer(customer.token));
    const used = mine.body.find((row) => row.code === "AYT-ENVIO");
    expect(used.status).toBe("used");
    expect(used.order_id).toBe(created.body.id);
  });

  it("un cupón de negocio específico solo aplica a ese negocio", async () => {
    const other = await createBusiness(pool, { name: "Otra tienda", maxKm: 5 });
    const otherProduct = await createProduct(pool, other.id, { price: 5 });
    await createCoupon({ code: "AYT-OTRO", business_id: other.id });
    const redeemed = await http
      .post("/api/coupons/redeem", { code: "AYT-OTRO" })
      .set(bearer(customer.token));

    const wrong = await http
      .post("/api/orders/quote", orderPayload({ discount: { kind: "coupon", redemption_id: redeemed.body.id } }))
      .set(bearer(customer.token));
    expect(wrong.status).toBe(400);
    expect(wrong.body.code).toBe("coupon_invalid");

    const right = await http
      .post(
        "/api/orders/quote",
        orderPayload({
          business_id: other.id,
          items: [{ product_id: otherProduct.id, quantity: 8 }],
          discount: { kind: "coupon", redemption_id: redeemed.body.id },
        })
      )
      .set(bearer(customer.token));
    expect(right.status).toBe(200);
    expect(right.body.discount_kind).toBe("coupon");
  });

  it("devuelve el crédito al cancelar el pedido", async () => {
    await createCoupon({ code: "AYT-REGRESA" });
    const redeemed = await http
      .post("/api/coupons/redeem", { code: "AYT-REGRESA" })
      .set(bearer(customer.token));
    const discount = { kind: "coupon", redemption_id: redeemed.body.id };

    const created = await http
      .post("/api/orders", orderPayload({ discount }))
      .set(bearer(customer.token));
    await http.post(`/api/orders/${created.body.id}/cancel`).set(bearer(customer.token));

    const mine = await http.get("/api/coupons/mine").set(bearer(customer.token));
    const restored = mine.body.find((row) => row.code === "AYT-REGRESA");
    expect(restored.status).toBe("available");
    expect(restored.order_id).toBeNull();

    const reusable = await http
      .post("/api/orders", orderPayload({ discount }))
      .set(bearer(customer.token));
    expect(reusable.status).toBe(201);
    expect(reusable.body.discount_kind).toBe("coupon");
  });

  it("solo el super admin administra cupones", async () => {
    const customerAttempt = await http
      .post("/api/_super/coupons", { code: "AYT-NOPE" })
      .set(bearer(customer.token));
    expect(customerAttempt.status).toBe(403);

    const superAdmin = await registerUser(app, { phone: "3323330009", first: "Super" });
    await makeSuperAdmin(pool, superAdmin.uid);

    const created = await http
      .post("/api/_super/coupons", { code: "ayt-admin", description: "Global", active: true })
      .set(bearer(superAdmin.token));
    expect(created.status).toBe(201);
    expect(created.body.code).toBe("AYT-ADMIN");

    const list = await http.get("/api/_super/coupons").set(bearer(superAdmin.token));
    expect(list.status).toBe(200);
    expect(list.body.some((coupon) => coupon.code === "AYT-ADMIN")).toBe(true);
  });

  it("los cupones de sistema son de solo lectura (solo activar/desactivar)", async () => {
    const superAdmin = await registerUser(app, { phone: "3323330011", first: "Super2" });
    await makeSuperAdmin(pool, superAdmin.uid);

    const list = await http.get("/api/_super/coupons").set(bearer(superAdmin.token));
    const welcome = list.body.find((coupon) => coupon.code === "AYT-BIENVENIDA");
    expect(welcome.system_kind).toBe("welcome");

    const remove = await http
      .delete(`/api/_super/coupons/${welcome.id}`)
      .set(bearer(superAdmin.token));
    expect(remove.status).toBe(400);

    const edit = await http
      .put(`/api/_super/coupons/${welcome.id}`, { description: "otro" })
      .set(bearer(superAdmin.token));
    expect(edit.status).toBe(400);

    const toggle = await http
      .put(`/api/_super/coupons/${welcome.id}`, { active: false })
      .set(bearer(superAdmin.token));
    expect(toggle.status).toBe(200);
    expect(toggle.body.active).toBe(false);
  });
});
