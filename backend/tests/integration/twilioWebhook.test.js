import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import crypto from "crypto";
import request from "supertest";
import { all, setupTestApp } from "../helpers/api.js";

const TOKEN = "test-auth-token";
const APP_URL = "https://test.example.com";
const PATH = "/api/phone/twilio-events";

let app;
let pool;

const eventPayload = (overrides = {}) => [
  {
    specversion: "1.0",
    type: "com.twilio.accountsecurity.verify.message.delivered",
    id: `evt-${crypto.randomUUID()}`,
    time: "2026-02-17T09:20:25.336Z",
    data: {
      channel: "SMS",
      verification_sid: "VEaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      to: "+523312345678",
      mcc: "334",
      mnc: "05",
      number_segments: 1,
      account_sid: "ACaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      attempt_sid: "VLaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      has_fallback: false,
      is_fallback: false,
      service_sid: "VAaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      message_status: "DELIVERED",
      created_at: "2026-02-17T09:20:25.336Z",
      ...overrides,
    },
  },
];

const postEvent = async (raw, { signature } = {}) => {
  const hash = crypto.createHash("sha256").update(Buffer.from(raw, "utf8")).digest("hex");
  const url = `${APP_URL}${PATH}?bodySHA256=${hash}`;
  const sig = signature ?? crypto.createHmac("sha1", TOKEN).update(Buffer.from(url, "utf8")).digest("base64");
  return request(app)
    .post(`${PATH}?bodySHA256=${hash}`)
    .set("x-load-test-key", process.env.LOAD_TEST_KEY)
    .set("Content-Type", "application/json")
    .set("X-Twilio-Signature", sig)
    .send(raw);
};

beforeAll(async () => {
  process.env.TWILIO_AUTH_TOKEN = TOKEN;
  process.env.APP_URL = APP_URL;
  ({ app, pool } = await setupTestApp());
});

afterAll(async () => {
  await pool.end();
});

describe("twilio verify message status webhook", () => {
  it("rechaza solicitudes sin firma", async () => {
    const raw = JSON.stringify(eventPayload());
    const res = await request(app)
      .post(`${PATH}?bodySHA256=x`)
      .set("x-load-test-key", process.env.LOAD_TEST_KEY)
      .set("Content-Type", "application/json")
      .send(raw);
    expect(res.status).toBe(403);
  });

  it("rechaza una firma inválida", async () => {
    const raw = JSON.stringify(eventPayload());
    const res = await postEvent(raw, { signature: "firma-invalida" });
    expect(res.status).toBe(403);
  });

  it("persiste un evento delivered con firma válida", async () => {
    const raw = JSON.stringify(eventPayload());
    const res = await postEvent(raw);
    expect(res.status).toBe(200);

    const rows = await all(
      pool,
      "SELECT * FROM twilio_message_events WHERE to_phone = $1 AND message_status = $2",
      ["+523312345678", "DELIVERED"]
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].channel).toBe("SMS");
    expect(rows[0].attempt_sid).toBe("VLaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa");
    expect(rows[0].mcc).toBe("334");
  });

  it("persiste un evento undelivered", async () => {
    const raw = JSON.stringify(eventPayload({ message_status: "UNDELIVERED" }));
    const res = await postEvent(raw);
    expect(res.status).toBe(200);

    const rows = await all(pool, "SELECT * FROM twilio_message_events WHERE message_status = $1", ["UNDELIVERED"]);
    expect(rows).toHaveLength(1);
    expect(rows[0].verification_sid).toBe("VEaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa");
  });

  it("es idempotente ante reintentos con el mismo event id", async () => {
    const raw = JSON.stringify(eventPayload({ to: "+523399887766" }));
    await postEvent(raw);
    await postEvent(raw);

    const rows = await all(pool, "SELECT * FROM twilio_message_events WHERE to_phone = $1", ["+523399887766"]);
    expect(rows).toHaveLength(1);
  });

  it("responde 503 si Twilio no está configurado", async () => {
    const previous = process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_AUTH_TOKEN;
    try {
      const raw = JSON.stringify(eventPayload({ to: "+523300001111" }));
      const res = await postEvent(raw);
      expect(res.status).toBe(503);
    } finally {
      process.env.TWILIO_AUTH_TOKEN = previous;
    }
  });
});
