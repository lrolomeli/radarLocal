import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  api,
  bearer,
  createBusiness,
  makeSuperAdmin,
  registerUser,
  resetData,
  setupTestApp,
} from "../helpers/api.js";
import { buildPlaceKey } from "../../helpers/places.js";

let app;
let pool;
let http;
let customer;
let customer2;
let superAdmin;
let business;

const requestPayload = (overrides = {}) => ({
  business_name: "Taquería Doña Mary",
  category: "restaurantes",
  address: {
    street: "Calle Falsa",
    ext_num: "123",
    colonia: "Centro",
    city: "Guadalajara",
    zip: "44100",
  },
  neighborhood: "Centro",
  contact_phone: "3312345678",
  notes: "Quiero registrar mi negocio.",
  ...overrides,
});

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  customer = await registerUser(app, { phone: "3390000001", first: "Cliente" });
  customer2 = await registerUser(app, { phone: "3390000002", first: "Cliente2" });
  superAdmin = await registerUser(app, { phone: "3390000003", first: "Super" });
  await makeSuperAdmin(pool, superAdmin.uid);
  business = await createBusiness(pool, { name: "Taquería Doña Mary" });
});

describe("solicitudes de alta", () => {
  it("crea una solicitud nueva con teléfono verificado", async () => {
    const res = await http
      .post("/api/business-requests")
      .set(bearer(customer.token))
      .send(requestPayload());

    expect(res.status).toBe(201);
    expect(res.body.data.business_name).toBe("Taquería Doña Mary");
    expect(res.body.data.status).toBe("new");
    expect(res.body.data.source).toBe("form");
  });

  it("bloquea cuentas sin teléfono verificado", async () => {
    await pool.query("UPDATE users SET phone_verified = false WHERE uid = $1", [customer.uid]);

    const res = await http
      .post("/api/business-requests")
      .set(bearer(customer.token))
      .send(requestPayload());

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("phone_not_verified");
  });

  it("limita a una solicitud cada 24 horas", async () => {
    await http
      .post("/api/business-requests")
      .set(bearer(customer.token))
      .send(requestPayload());

    const second = await http
      .post("/api/business-requests")
      .set(bearer(customer.token))
      .send(requestPayload({ business_name: "Otro negocio" }));

    expect(second.status).toBe(429);
    expect(second.body.code).toBe("request_limit");
  });

  it("vincula un perfil de comunidad existente", async () => {
    const placeKey = buildPlaceKey("Taquería Doña Mary", 20.66, -103.35);
    await pool.query(
      `UPDATE businesses
       SET profile_status = 'community', latitude = 20.66, longitude = -103.35, place_key = $2
       WHERE id = $1`,
      [business.id, placeKey]
    );

    const res = await http
      .post("/api/business-requests")
      .set(bearer(customer.token))
      .send(
        requestPayload({
          latitude: 20.66,
          longitude: -103.35,
        })
      );

    expect(res.status).toBe(201);
    expect(res.body.data.business_id).toBe(business.id);
    expect(res.body.data.source).toBe("community_claim");
  });
});

describe("bandeja del super admin", () => {
  it("lista, contacta y activa una solicitud", async () => {
    const created = await http
      .post("/api/business-requests")
      .set(bearer(customer.token))
      .send(requestPayload());

    const list = await http
      .get("/api/_super/business-requests")
      .set(bearer(superAdmin.token));
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);

    const contacted = await http
      .put(`/api/_super/business-requests/${created.body.data.id}`)
      .set(bearer(superAdmin.token))
      .send({ status: "contacted" });
    expect(contacted.status).toBe(200);
    expect(contacted.body.data.status).toBe("contacted");
    expect(contacted.body.data.contacted_at).toBeTruthy();

    const activated = await http
      .put(`/api/_super/business-requests/${created.body.data.id}`)
      .set(bearer(superAdmin.token))
      .send({ status: "activated", business_id: business.id });
    expect(activated.status).toBe(200);
    expect(activated.body.data.status).toBe("activated");
    expect(activated.body.data.activated_business_id).toBe(business.id);
  });
});

describe("invitaciones", () => {
  it("genera una invitación, la valida y la usa para una solicitud", async () => {
    const invite = await http
      .post("/api/_super/invites")
      .set(bearer(superAdmin.token))
      .send({
        type: "business",
        max_uses: 1,
        expires_in_days: 30,
        prefill: {
          business_name: "Negocio invitado",
          neighborhood: "Centro",
        },
      });

    expect(invite.status).toBe(201);
    expect(invite.body.data.token).toBeTruthy();
    expect(invite.body.data.path).toContain("/negocios/registro?invite=");

    const status = await http.get(`/api/invites/${invite.body.data.token}`);
    expect(status.status).toBe(200);
    expect(status.body.data.valid).toBe(true);
    expect(status.body.data.prefill.business_name).toBe("Negocio invitado");

    const request = await http
      .post("/api/business-requests")
      .set(bearer(customer2.token))
      .send({
        invite_token: invite.body.data.token,
        contact_phone: "3312345678",
      });

    expect(request.status).toBe(201);
    expect(request.body.data.source).toBe("invite");
    expect(request.body.data.business_name).toBe("Negocio invitado");

    const reused = await http
      .post("/api/business-requests")
      .set(bearer(customer.token))
      .send({
        invite_token: invite.body.data.token,
        contact_phone: "3312345678",
      });
    expect(reused.status).toBe(400);
    expect(reused.body.code).toBe("invalid_invite");
  });

  it("lista y revoca invitaciones", async () => {
    const invite = await http
      .post("/api/_super/invites")
      .set(bearer(superAdmin.token))
      .send({ type: "explorer", max_uses: 5, expires_in_days: 7 });

    const list = await http.get("/api/_super/invites").set(bearer(superAdmin.token));
    expect(list.status).toBe(200);
    expect(list.body.data.map((item) => item.id)).toContain(invite.body.data.id);

    const revoked = await http
      .delete(`/api/_super/invites/${invite.body.data.id}`)
      .set(bearer(superAdmin.token));
    expect(revoked.status).toBe(200);
  });
});
