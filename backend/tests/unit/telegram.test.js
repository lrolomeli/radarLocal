import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, jest } from "@jest/globals";

let telegram;
const originalFetch = global.fetch;

beforeAll(async () => {
  telegram = await import("../../helpers/telegram.js");
});

afterEach(() => {
  delete process.env.TELEGRAM_BOT_TOKEN;
  delete process.env.TELEGRAM_CHAT_ID;
  delete process.env.TELEGRAM_DISABLED;
  global.fetch = originalFetch;
});

afterAll(() => {
  global.fetch = originalFetch;
});

const mockFetch = (impl) => {
  global.fetch = jest.fn(impl);
};

describe("helpers/telegram", () => {
  beforeEach(() => {
    global.fetch = originalFetch;
  });

  it("omite el envío sin configuración", async () => {
    mockFetch(() => Promise.resolve({ ok: true }));
    const result = await telegram.sendTelegram({ body: "hola" });
    expect(result.status).toBe("skipped");
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("omite el envío cuando está deshabilitado", async () => {
    process.env.TELEGRAM_BOT_TOKEN = "token";
    process.env.TELEGRAM_CHAT_ID = "123";
    process.env.TELEGRAM_DISABLED = "true";
    mockFetch(() => Promise.resolve({ ok: true }));
    const result = await telegram.sendTelegram({ body: "hola" });
    expect(result.status).toBe("skipped");
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("envía en HTML con el enlace al chat configurado", async () => {
    process.env.TELEGRAM_BOT_TOKEN = "secret-token";
    process.env.TELEGRAM_CHAT_ID = "12345";
    mockFetch(() => Promise.resolve({ ok: true, json: async () => ({}) }));

    const result = await telegram.sendTelegram({
      body: "Nuevo pedido AYT-000001",
      link: "https://delivery.aytencargo.com/super/ordenes?order=1",
      linkLabel: "Ver pedido",
    });

    expect(result.status).toBe("sent");
    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toBe("https://api.telegram.org/botsecret-token/sendMessage");
    const payload = JSON.parse(options.body);
    expect(payload.chat_id).toBe("12345");
    expect(payload.parse_mode).toBe("HTML");
    expect(payload.text).toContain("Nuevo pedido AYT-000001");
    expect(payload.text).toContain(
      '<a href="https://delivery.aytencargo.com/super/ordenes?order=1">Ver pedido</a>'
    );
  });

  it("envía a varios chats separados por coma", async () => {
    process.env.TELEGRAM_BOT_TOKEN = "token";
    process.env.TELEGRAM_CHAT_ID = "111, 222";
    mockFetch(() => Promise.resolve({ ok: true, json: async () => ({}) }));

    const result = await telegram.sendTelegram({ body: "hola" });

    expect(result.status).toBe("sent");
    expect(global.fetch).toHaveBeenCalledTimes(2);
    expect(telegram.telegramChatIds()).toEqual(["111", "222"]);
  });

  it("reporta error cuando la API responde con fallo", async () => {
    process.env.TELEGRAM_BOT_TOKEN = "token";
    process.env.TELEGRAM_CHAT_ID = "123";
    mockFetch(() =>
      Promise.resolve({ ok: false, status: 400, json: async () => ({ description: "chat not found" }) })
    );

    const result = await telegram.sendTelegram({ body: "hola" });

    expect(result.status).toBe("error");
    expect(result.error).toContain("chat not found");
  });

  it("genera la entrada de auditoría solo si hay configuración", () => {
    expect(telegram.superTelegramEntries({ body: "x" })).toEqual([]);
    process.env.TELEGRAM_BOT_TOKEN = "token";
    process.env.TELEGRAM_CHAT_ID = "123";
    const entries = telegram.superTelegramEntries({ body: "x", link: "https://x", linkLabel: "Ver" });
    expect(entries).toHaveLength(1);
    expect(entries[0].channel).toBe("telegram");
    expect(entries[0].role).toBe("super");
    expect(entries[0].recipient).toBe("123");
  });
});
