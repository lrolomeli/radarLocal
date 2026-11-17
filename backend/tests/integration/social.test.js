import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  api,
  bearer,
  createBusiness,
  registerUser,
  resetData,
  setupTestApp,
} from "../helpers/api.js";
import explorerService from "../../src/services/explorerService.js";

let app;
let pool;
let http;

const query = (text, params) => pool.query(text, params);

const setPlace = (id, fields) =>
  pool.query(
    `UPDATE businesses
     SET latitude = $2, longitude = $3, profile_status = $4, neighborhood = $5,
         fulfillment_mode = $6, rating_avg = $7, rating_count = $8
     WHERE id = $1`,
    [
      id,
      fields.latitude,
      fields.longitude,
      fields.profile_status || "active",
      fields.neighborhood || null,
      fields.fulfillment_mode || "pickup",
      fields.rating_avg || 0,
      fields.rating_count || 0,
    ]
  );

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
});

describe("explorer API", () => {
  it("expone los rangos públicamente", async () => {
    const res = await http.get("/api/explorer/ranks");
    expect(res.status).toBe(200);
    expect(res.body.data.map((rank) => rank.key)).toEqual([
      "novato",
      "explorador",
      "gallo",
      "viejito_sabio",
    ]);
  });

  it("requiere autenticación para el perfil", async () => {
    const res = await http.get("/api/explorer/me");
    expect(res.status).toBe(401);
  });

  it("devuelve el perfil inicial del explorador", async () => {
    const user = await registerUser(app, { phone: "3310000001" });
    const res = await http.get("/api/explorer/me").set(bearer(user.token));
    expect(res.status).toBe(200);
    expect(res.body.data.progress.rank.key).toBe("novato");
    expect(res.body.data.user.explorer_xp).toBe(0);
    expect(res.body.data.user.trust_score).toBe(50);
    expect(res.body.data.stats).toEqual(
      expect.objectContaining({
        reviews: 0,
        places: 0,
        confirmations: 0,
        confirmations_received: 0,
        published_places: 0,
        pending_places: 0,
      })
    );
  });

  it("suma XP, respeta el tope diario y evita duplicados", async () => {
    const user = await registerUser(app, { phone: "3310000002" });

    const first = await explorerService.awardXp(query, {
      userId: user.uid,
      eventKey: "test:first",
      eventType: "review",
      points: 90,
    });
    expect(first.awarded).toBe(90);
    expect(first.xp).toBe(90);

    const capped = await explorerService.awardXp(query, {
      userId: user.uid,
      eventKey: "test:capped",
      eventType: "review",
      points: 50,
    });
    expect(capped.awarded).toBe(10);
    expect(capped.xp).toBe(100);

    const duplicate = await explorerService.awardXp(query, {
      userId: user.uid,
      eventKey: "test:first",
      eventType: "review",
      points: 90,
    });
    expect(duplicate.duplicate).toBe(true);

    const events = await pool.query(
      "SELECT COUNT(*)::int AS count FROM explorer_events WHERE user_id = $1",
      [user.uid]
    );
    expect(events.rows[0].count).toBe(2);
  });

  it("sube de rango al acumular XP en días distintos", async () => {
    const user = await registerUser(app, { phone: "3310000003" });

    await explorerService.awardXp(query, {
      userId: user.uid,
      eventKey: "age:day-1",
      eventType: "age",
      points: 100,
    });
    await pool.query(
      "UPDATE explorer_events SET created_at = now() - interval '2 days' WHERE user_id = $1",
      [user.uid]
    );

    const nextDay = await explorerService.awardXp(query, {
      userId: user.uid,
      eventKey: "age:day-2",
      eventType: "age",
      points: 50,
    });
    expect(nextDay.xp).toBe(150);
    expect(nextDay.rank.key).toBe("explorador");

    const profile = await http.get("/api/explorer/me").set(bearer(user.token));
    expect(profile.body.data.progress.rank.key).toBe("explorador");
    expect(profile.body.data.progress.xpToNext).toBe(350);
  });

  it("ajusta confianza y otorga insignias una sola vez", async () => {
    const user = await registerUser(app, { phone: "3310000004" });

    expect(await explorerService.adjustTrust(query, user.uid, 10)).toBe(60);
    expect(await explorerService.adjustTrust(query, user.uid, -100)).toBe(0);

    const badge = await explorerService.awardBadge(query, user.uid, "primer-pin");
    expect(badge.badge_key).toBe("primer-pin");
    expect(await explorerService.awardBadge(query, user.uid, "primer-pin")).toBeNull();
  });
});

describe("places API", () => {
  it("valida lat y lng", async () => {
    const res = await http.get("/api/places/nearby?lat=abc&lng=-103.3");
    expect(res.status).toBe(400);
  });

  it("devuelve lugares cercanos y excluye ocultos y pendientes", async () => {
    const near = await createBusiness(pool, { name: "Tacos El Toro", category: "taquerias" });
    await setPlace(near.id, {
      latitude: 20.6597,
      longitude: -103.3496,
      neighborhood: "Centro",
      rating_avg: 4.5,
      rating_count: 10,
    });

    const far = await createBusiness(pool, { name: "Muy Lejos" });
    await setPlace(far.id, {
      latitude: 21.5,
      longitude: -104.5,
      neighborhood: "Lejos",
    });

    const hidden = await createBusiness(pool, { name: "Oculto" });
    await setPlace(hidden.id, {
      latitude: 20.6598,
      longitude: -103.3497,
      profile_status: "hidden",
      neighborhood: "Centro",
    });

    const pending = await createBusiness(pool, { name: "Pendiente" });
    await setPlace(pending.id, {
      latitude: 20.6599,
      longitude: -103.3498,
      profile_status: "pending_confirmation",
      neighborhood: "Centro",
    });

    const res = await http.get("/api/places/nearby?lat=20.6597&lng=-103.3496&radius=2");
    expect(res.status).toBe(200);
    const ids = res.body.data.map((place) => place.id);
    expect(ids).toContain(near.id);
    expect(ids).not.toContain(far.id);
    expect(ids).not.toContain(hidden.id);
    expect(ids).not.toContain(pending.id);
    expect(res.body.data[0].distance_km).toBe(0);

    const withPending = await http.get(
      "/api/places/nearby?lat=20.6597&lng=-103.3496&radius=2&include_pending=1"
    );
    expect(withPending.body.data.map((place) => place.id)).toContain(pending.id);
  });

  it("oculta la dirección exacta de lugares sin dirección pública", async () => {
    const place = await createBusiness(pool, { name: "Lugar Secreto" });
    await setPlace(place.id, {
      latitude: 20.66,
      longitude: -103.35,
      neighborhood: "Centro",
    });
    await pool.query("UPDATE businesses SET address_public = false WHERE id = $1", [place.id]);

    const res = await http.get("/api/places/nearby?lat=20.6597&lng=-103.3496&radius=2");
    const found = res.body.data.find((item) => item.id === place.id);
    expect(found.address).toBeNull();
    expect(found.latitude).toBe(20.66);
  });
});

describe("discover API", () => {
  it("devuelve categorías, colonias, destacados y listas", async () => {
    const business = await createBusiness(pool, { name: "Taquería Centro", category: "taquerias" });
    await setPlace(business.id, {
      latitude: 20.6597,
      longitude: -103.3496,
      neighborhood: "Centro",
      rating_avg: 4.8,
      rating_count: 20,
    });

    await pool.query(
      `INSERT INTO business_lists (title, slug, description, is_curated, is_public)
       VALUES ('Joyitas del Centro', 'joyitas-centro', 'Lo mejor del barrio', true, true)`
    );

    const res = await http.get("/api/discover");
    expect(res.status).toBe(200);
    expect(res.body.data.categories).toEqual(
      expect.arrayContaining([expect.objectContaining({ category: "taquerias", count: 1 })])
    );
    expect(res.body.data.neighborhoods).toEqual(
      expect.arrayContaining([expect.objectContaining({ neighborhood: "Centro", count: 1 })])
    );
    expect(res.body.data.top_rated[0]).toEqual(
      expect.objectContaining({ id: business.id, rating_avg: "4.80" })
    );
    expect(res.body.data.lists[0]).toEqual(
      expect.objectContaining({ slug: "joyitas-centro", is_curated: true, items_count: 0 })
    );
  });
});
