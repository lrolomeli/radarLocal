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

let app;
let pool;
let http;
let user;
let superAdmin;

const claimPayload = (overrides = {}) => ({
  claimant_name: "Dueño del local",
  phone: "3377770001",
  email: "dueno@test.mx",
  relationship: "owner",
  message: "Mi número aparece en Google Maps",
  terms_accepted: true,
  terms_version: "1.0",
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
  user = await registerUser(app, { phone: "3377770010", first: "Cliente" });
  superAdmin = await registerUser(app, { phone: "3377770011", first: "Super" });
  await makeSuperAdmin(pool, superAdmin.uid);
});

const superPut = (path, body) =>
  http.put(path, body).set(bearer(superAdmin.token));

describe("consentimiento de negocios", () => {
  it("el registro guarda evidencia de términos y privacidad", async () => {
    const { rows } = await pool.query(
      `SELECT document, version, context, user_id
       FROM legal_acceptances
       WHERE user_id = $1
       ORDER BY document`,
      [user.uid]
    );
    expect(rows.map((row) => row.document)).toEqual(["client_terms", "privacy"]);
    expect(rows.every((row) => row.user_id === user.uid)).toBe(true);
    expect(rows.every((row) => row.context === "register")).toBe(true);
  });

  it("el alta de autoservicio exige términos de negocio y marca consentimiento", async () => {
    const payload = {
      name: "Frutería con consentimiento",
      slug: `fruteria-${Math.random().toString(36).slice(2, 8)}`,
      category: "frutas-verduras",
      address: {
        street: "Av. Hidalgo",
        ext_num: "100",
        colonia: "Centro",
        city: "Guadalajara",
        zip: "44100",
        latitude: 20.6597,
        longitude: -103.3496,
      },
    };

    const withoutTerms = await http
      .post("/api/businesses", payload)
      .set(bearer(user.token));
    expect(withoutTerms.status).toBe(400);

    const created = await http
      .post("/api/businesses", {
        ...payload,
        terms_accepted: true,
        terms_version: "1.0",
      })
      .set(bearer(user.token));
    expect(created.status).toBe(201);
    expect(created.body.consent_status).toBe("approved");
    expect(created.body.consent_source).toBe("self_registration");

    const evidence = await pool.query(
      `SELECT document, context, subject_id
       FROM legal_acceptances
       WHERE subject_type = 'business' AND subject_id = $1`,
      [String(created.body.id)]
    );
    expect(evidence.rows).toHaveLength(1);
    expect(evidence.rows[0].document).toBe("business_terms");
    expect(evidence.rows[0].context).toBe("business_create");
  });

  it("rechaza una versión de términos desactualizada", async () => {
    const business = await createBusiness(pool);
    const res = await http.post(
      `/api/businesses/${business.slug}/claim`,
      claimPayload({ terms_version: "0.0" })
    );
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("terms_version_mismatch");
  });

  it("permite reclamar sin cuenta y el super admin aprueba manualmente", async () => {
    const business = await createBusiness(pool);
    expect(business.consent_status).toBe("unverified");

    const claim = await http.post(
      `/api/businesses/${business.slug}/claim`,
      claimPayload()
    );
    expect(claim.status).toBe(201);
    expect(claim.body.status).toBe("pending");

    const afterClaim = await pool.query(
      "SELECT consent_status FROM businesses WHERE id = $1",
      [business.id]
    );
    expect(afterClaim.rows[0].consent_status).toBe("pending");

    const duplicate = await http.post(
      `/api/businesses/${business.slug}/claim`,
      claimPayload({ phone: "3377770002" })
    );
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe("business_claim_pending");

    const list = await http
      .get("/api/_super/business-claims?status=pending")
      .set(bearer(superAdmin.token));
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].business_id).toBe(business.id);

    const approved = await superPut(`/api/_super/business-claims/${claim.body.id}`, {
      action: "approve",
    });
    expect(approved.status).toBe(200);
    expect(approved.body.business.consent_status).toBe("approved");
    expect(approved.body.business.consent_source).toBe("claim");

    const storefront = await http.get(`/api/businesses/${business.slug}`);
    expect(storefront.status).toBe(200);
    expect(storefront.body.business.consent_status).toBe("approved");
  });

  it("si el reclamante tiene cuenta, usa sus datos y la aprobación lo agrega como admin", async () => {
    const business = await createBusiness(pool);

    const claim = await http
      .post(
        `/api/businesses/${business.slug}/claim`,
        claimPayload({
          claimant_name: "Nombre del formulario",
          phone: "3399999999",
          email: "formulario@test.mx",
        })
      )
      .set(bearer(user.token));
    expect(claim.status).toBe(201);
    expect(claim.body.user_id).toBe(user.uid);
    expect(claim.body.claimant_name).toBe("Cliente User");
    expect(claim.body.phone).toBe(user.phone);
    expect(claim.body.email).toBe(user.email);

    const list = await http
      .get("/api/_super/business-claims?status=pending")
      .set(bearer(superAdmin.token));
    const row = list.body.find((item) => item.id === claim.body.id);
    expect(row.user_id).toBe(user.uid);
    expect(row.user_first_name).toBe("Cliente");
    expect(row.user_last_name).toBe("User");
    expect(row.user_email).toBe(user.email);
    expect(row.user_phone).toBe(user.phone);

    const approved = await superPut(`/api/_super/business-claims/${claim.body.id}`, {
      action: "approve",
    });
    expect(approved.status).toBe(200);

    const member = await pool.query(
      "SELECT role FROM business_members WHERE business_id = $1 AND user_id = $2",
      [business.id, user.uid]
    );
    expect(member.rows[0]?.role).toBe("admin");
  });

  it("al rechazar, el negocio vuelve a no verificado", async () => {
    const business = await createBusiness(pool);
    const claim = await http.post(
      `/api/businesses/${business.slug}/claim`,
      claimPayload()
    );
    expect(claim.status).toBe(201);

    const rejected = await superPut(`/api/_super/business-claims/${claim.body.id}`, {
      action: "reject",
      reason: "No se pudo verificar la identidad",
    });
    expect(rejected.status).toBe(200);
    expect(rejected.body.status).toBe("rejected");

    const businessRow = await pool.query(
      "SELECT consent_status FROM businesses WHERE id = $1",
      [business.id]
    );
    expect(businessRow.rows[0].consent_status).toBe("unverified");
  });

  it("la solicitud de repartidor guarda evidencia de sus términos", async () => {
    const res = await http
      .post("/api/profile/become-driver")
      .set(bearer(user.token))
      .send({ terms_accepted: true, terms_version: "1.0" });
    expect(res.status).toBe(200);

    const { rows } = await pool.query(
      `SELECT document, context FROM legal_acceptances
       WHERE user_id = $1 AND document = 'driver_terms'`,
      [user.uid]
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].context).toBe("driver_request");
  });
});
