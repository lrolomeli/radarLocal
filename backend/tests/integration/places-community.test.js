import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  api,
  bearer,
  makeSuperAdmin,
  registerUser,
  resetData,
  setupTestApp,
} from "../helpers/api.js";

let app;
let pool;
let http;
let creator;
let confirmer;
let confirmer2;
let confirmer3;
let other;

const makeOlder = (uid) =>
  pool.query("UPDATE users SET created_at = now() - interval '8 days' WHERE uid = $1", [uid]);

const placePayload = (overrides = {}) => ({
  name: "Cocina Secreta",
  description: "Comida casera escondida en la colonia, recomendada por los vecinos.",
  category: "comida",
  address: {
    street: "Calle Falsa",
    ext_num: "123",
    colonia: "Centro",
    city: "Guadalajara",
    zip: "44100",
  },
  neighborhood: "Centro",
  latitude: 20.66,
  longitude: -103.35,
  checkin_latitude: 20.66,
  checkin_longitude: -103.35,
  address_public: false,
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
  creator = await registerUser(app, { phone: "3380000001", first: "Creador" });
  confirmer = await registerUser(app, { phone: "3380000002", first: "Confirma" });
  confirmer2 = await registerUser(app, { phone: "3380000003", first: "Confirma2" });
  confirmer3 = await registerUser(app, { phone: "3380000004", first: "Confirma3" });
  other = await registerUser(app, { phone: "3380000005", first: "Otro" });
  await makeOlder(confirmer.uid);
  await makeOlder(confirmer2.uid);
  await makeOlder(confirmer3.uid);
});

describe("pines comunitarios", () => {
  it("crea un lugar pendiente y deduplica por zona", async () => {
    const created = await http
      .post("/api/places")
      .set(bearer(creator.token))
      .send(placePayload());

    expect(created.status).toBe(201);
    expect(created.body.data.profile_status).toBe("pending_confirmation");
    expect(created.body.data.confirmation_count).toBe(0);
    expect(created.body.data.required_confirmations).toBe(3);

    const duplicate = await http
      .post("/api/places")
      .set(bearer(other.token))
      .send(placePayload({ name: "Cocina Secreta 2" }));

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe("duplicate_place");
    expect(duplicate.body.details.candidate.name).toBeTruthy();
  });

  it("limita a un lugar por día y lo salta el super admin", async () => {
    await http.post("/api/places").set(bearer(creator.token)).send(placePayload());

    const second = await http
      .post("/api/places")
      .set(bearer(creator.token))
      .send(
        placePayload({
          name: "Otro Lugar",
          latitude: 20.67,
          longitude: -103.36,
          checkin_latitude: 20.67,
          checkin_longitude: -103.36,
        })
      );
    expect(second.status).toBe(429);
    expect(second.body.code).toBe("daily_limit");

    await makeSuperAdmin(pool, creator.uid);
    const adminPlace = await http
      .post("/api/places")
      .set(bearer(creator.token))
      .send(
        placePayload({
          name: "Lugar del admin",
          latitude: 20.68,
          longitude: -103.37,
          checkin_latitude: 20.68,
          checkin_longitude: -103.37,
        })
      );
    expect(adminPlace.status).toBe(201);
    expect(adminPlace.body.data.profile_status).toBe("community");
  });

  it("oculta el lugar pendiente del directorio y del storefront", async () => {
    const created = await http
      .post("/api/places")
      .set(bearer(creator.token))
      .send(placePayload());
    const { id, slug } = created.body.data;

    const directory = await http.get("/api/businesses");
    expect(directory.body.map((item) => item.slug)).not.toContain(slug);

    const storefront = await http.get(`/api/businesses/${slug}`);
    expect(storefront.status).toBe(404);

    const asCreator = await http.get(`/api/places/${id}`).set(bearer(creator.token));
    expect(asCreator.status).toBe(200);

    const asOther = await http.get(`/api/places/${id}`).set(bearer(other.token));
    expect(asOther.status).toBe(404);
  });

  it("muestra pendientes cercanos, confirma y publica al llegar al umbral", async () => {
    const created = await http
      .post("/api/places")
      .set(bearer(creator.token))
      .send(placePayload());
    const { id, slug } = created.body.data;

    const nearby = await http
      .get("/api/places/pending-nearby?lat=20.66&lng=-103.35&radius=2")
      .set(bearer(confirmer.token));
    expect(nearby.status).toBe(200);
    expect(nearby.body.data.map((item) => item.id)).toContain(id);

    const ownNearby = await http
      .get("/api/places/pending-nearby?lat=20.66&lng=-103.35&radius=2")
      .set(bearer(creator.token));
    expect(ownNearby.body.data.map((item) => item.id)).not.toContain(id);

    const ownConfirm = await http
      .post(`/api/places/${id}/confirm`)
      .set(bearer(creator.token))
      .send({ latitude: 20.66, longitude: -103.35 });
    expect(ownConfirm.status).toBe(400);
    expect(ownConfirm.body.code).toBe("own_place");

    const far = await http
      .post(`/api/places/${id}/confirm`)
      .set(bearer(confirmer.token))
      .send({ latitude: 20.7, longitude: -103.4 });
    expect(far.status).toBe(403);
    expect(far.body.code).toBe("checkin_too_far");

    const first = await http
      .post(`/api/places/${id}/confirm`)
      .set(bearer(confirmer.token))
      .send({ latitude: 20.66, longitude: -103.35 });
    expect(first.status).toBe(200);
    expect(first.body.data.confirmation_count).toBe(1);
    expect(first.body.data.published).toBe(false);

    const repeated = await http
      .post(`/api/places/${id}/confirm`)
      .set(bearer(confirmer.token))
      .send({ latitude: 20.66, longitude: -103.35 });
    expect(repeated.status).toBe(409);

    const second = await http
      .post(`/api/places/${id}/confirm`)
      .set(bearer(confirmer2.token))
      .send({ latitude: 20.66, longitude: -103.35 });
    expect(second.body.data.published).toBe(false);

    const third = await http
      .post(`/api/places/${id}/confirm`)
      .set(bearer(confirmer3.token))
      .send({ latitude: 20.66, longitude: -103.35 });
    expect(third.body.data.published).toBe(true);
    expect(third.body.data.confirmation_count).toBe(3);

    const publicPlace = await http.get(`/api/places/${id}`).set(bearer(confirmer.token));
    expect(publicPlace.body.data.profile_status).toBe("community");
    expect(publicPlace.body.data.address.street).toBeUndefined();

    const storefront = await http.get(`/api/businesses/${slug}`);
    expect(storefront.status).toBe(200);
    expect(storefront.body.business.profile_status).toBe("community");
    expect(storefront.body.business.address.street).toBeUndefined();

    const directory = await http.get("/api/businesses");
    expect(directory.body.map((item) => item.slug)).toContain(slug);

    const explorer = await http.get("/api/explorer/me").set(bearer(creator.token));
    expect(explorer.body.data.stats.places).toBe(1);
    expect(explorer.body.data.stats.published_places).toBe(1);
    expect(explorer.body.data.stats.confirmations_received).toBe(3);
    expect(explorer.body.data.missions.find((mission) => mission.key === "published").done).toBe(
      true
    );
    expect(explorer.body.data.user.explorer_xp).toBeGreaterThanOrEqual(90);
  });
});
