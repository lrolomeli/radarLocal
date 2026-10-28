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
let admin;
let regular;

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  admin = await registerUser(app, { phone: "3300000001", first: "Super" });
  await makeSuperAdmin(pool, admin.uid);
  regular = await registerUser(app, { phone: "3300000002", first: "Cliente" });
});

describe("dashboard del super admin", () => {
  it("devuelve conteos y listas operativas", async () => {
    const business = await createBusiness(pool);
    await pool.query(
      "UPDATE businesses SET active = false, publication_requested_at = now() WHERE id = $1",
      [business.id]
    );
    await pool.query(
      "UPDATE users SET driver_requested = true, driver_requested_at = now() WHERE uid = $1",
      [regular.uid]
    );
    await pool.query(
      `INSERT INTO orders (order_number, user_id, business_id, status, total, items_count)
       VALUES ('DASH-1', $1, $2, 'pending', 100, 2),
              ('DASH-2', $1, $2, 'accepted', 200, 3),
              ('DASH-3', $1, $2, 'delivered', 300, 1)`,
      [regular.uid, business.id]
    );

    const res = await http.get("/api/_super/dashboard").set(bearer(admin.token));

    expect(res.status).toBe(200);
    expect(res.body.counts.active_orders).toBe(2);
    expect(res.body.counts.pending_orders).toBe(1);
    expect(res.body.counts.pending_businesses).toBe(1);
    expect(res.body.counts.driver_requests).toBe(1);
    expect(res.body.counts.total_users).toBeGreaterThanOrEqual(2);
    expect(res.body.active_orders).toHaveLength(2);
    expect(res.body.pending_businesses).toHaveLength(1);
    expect(res.body.pending_businesses[0].name).toBe(business.name);
    expect(res.body.driver_requests[0].uid).toBe(regular.uid);
    expect(res.body.recent_users.length).toBeGreaterThanOrEqual(2);
  });

  it("solo el super admin puede consultarlo", async () => {
    const res = await http.get("/api/_super/dashboard").set(bearer(regular.token));
    expect(res.status).toBe(403);
  });
});
