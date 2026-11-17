import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  api,
  createBusiness,
  resetData,
  setupTestApp,
} from "../helpers/api.js";

let app;
let pool;
let http;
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
  business = await createBusiness(pool, { name: "Negocio SEO" });
});

describe("SEO", () => {
  it("genera sitemap.xml con las páginas públicas y los negocios", async () => {
    const res = await http.get("/sitemap.xml");
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("application/xml");
    expect(res.text).toContain("<urlset");
    expect(res.text).toContain(`/${business.slug}`);
    expect(res.text).toContain("/negocios");
    expect(res.text).toContain("/feed");
  });

  it("sirve robots.txt con el sitemap", async () => {
    const res = await http.get("/robots.txt");
    expect(res.status).toBe(200);
    expect(res.text).toContain("Sitemap:");
    expect(res.text).toContain("Disallow: /super");
  });
});
