const SEND_TIMEOUT_MS = 8000;

const isTelegramConfigured = () =>
  Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);

const telegramChatIds = () =>
  String(process.env.TELEGRAM_CHAT_ID || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

const withTimeout = (promise, label) =>
  Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`${label}: tiempo de espera agotado`)), SEND_TIMEOUT_MS)
    ),
  ]);

const renderText = ({ body, link, linkLabel }) => {
  if (!link) return body || "";
  const label = linkLabel || "Ver en la plataforma";
  return `${body}\n\n<a href="${link}">${label}</a>`;
};

const superTelegramEntries = ({ body, link, linkLabel }) =>
  isTelegramConfigured()
    ? [
        {
          channel: "telegram",
          role: "super",
          recipient: String(process.env.TELEGRAM_CHAT_ID || "").trim(),
          body,
          link,
          linkLabel,
        },
      ]
    : [];

async function sendTelegram({ body, link, linkLabel }) {
  if (process.env.TELEGRAM_DISABLED === "true") {
    return { status: "skipped", error: "Telegram deshabilitado" };
  }
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatIds = telegramChatIds();
  if (!token || !chatIds.length) return { status: "skipped", error: "Telegram no configurado" };

  const text = renderText({ body, link, linkLabel });
  let sent = 0;
  let lastError = null;
  for (const chatId of chatIds) {
    try {
      const response = await withTimeout(
        fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text,
            parse_mode: "HTML",
            disable_web_page_preview: false,
          }),
        }),
        "telegram"
      );
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(`Telegram ${response.status}: ${data.description || "error"}`);
      }
      sent++;
    } catch (err) {
      lastError = err.message;
      console.error(`[Telegram] chat ${chatId} → ${err.message}`);
    }
  }
  if (!sent) return { status: "error", error: lastError || "sin envíos" };
  return { status: "sent" };
}

export {
  isTelegramConfigured,
  telegramChatIds,
  sendTelegram,
  superTelegramEntries,
  renderText,
};
export default {
  isTelegramConfigured,
  telegramChatIds,
  sendTelegram,
  superTelegramEntries,
  renderText,
};
