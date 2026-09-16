const MODEL = () => process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
const API_KEY = () => process.env.GEMINI_API_KEY;

const isConfigured = () => {
  const key = API_KEY();
  return Boolean(key && !key.startsWith("CHANGE_ME"));
};

const unavailable = () => {
  const err = new Error("La IA no está configurada. Falta GEMINI_API_KEY en el entorno.");
  err.status = 503;
  return err;
};

async function callGemini(systemPrompt, parts, { json = true } = {}) {
  if (!isConfigured()) throw unavailable();

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL()}:generateContent`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY() },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.1,
        ...(json ? { responseMimeType: "application/json" } : {}),
      },
    }),
  });

  if (response.status === 429) {
    const err = new Error("La IA está saturada en este momento. Intenta de nuevo en unos minutos.");
    err.status = 429;
    throw err;
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    const err = new Error(`Error de la IA (${response.status})${detail ? `: ${detail.slice(0, 200)}` : ""}`);
    err.status = 502;
    throw err;
  }

  const data = await response.json();
  const text = (data.candidates?.[0]?.content?.parts || [])
    .map((part) => part.text || "")
    .join("")
    .trim();
  return text;
}

function parseJson(text) {
  if (!text) return null;
  const cleaned = text.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function buildCatalogPrompt(units, categories) {
  const unitList = units.map((u) => `${u.key} = ${u.name} (${u.short_label}, paso ${u.step})`).join("; ");
  const categoryList = categories.length ? categories.join(", ") : "(sin categorías previas)";
  return [
    "Eres un asistente que convierte listas de precios o catálogos de productos de abarrotes en JSON.",
    "Devuelve EXCLUSIVAMENTE un objeto JSON con la forma:",
    '{"products":[{"name":"string","category":"string","price":number,"unit_key":"string","description":"string"}]}',
    `Unidades válidas (usa la clave exacta): ${unitList}.`,
    "Si no estás seguro de la unidad, usa \"pieces\".",
    `Categorías preferidas (si aplica): ${categoryList}.`,
    "Precio en pesos mexicanos, solo número. No inventes productos que no aparezcan en el texto.",
  ].join("\n");
}

async function parseCatalog(text, units, categories) {
  if (!text || !String(text).trim()) {
    const err = new Error("No se recibió texto para procesar");
    err.status = 400;
    throw err;
  }
  const unitsByKey = new Set(units.map((u) => u.key));
  const raw = await callGemini(buildCatalogPrompt(units, categories), [{ text: String(text).slice(0, 15000) }]);
  const parsed = parseJson(raw);
  const products = Array.isArray(parsed?.products) ? parsed.products : [];

  return products
    .filter((p) => p && String(p.name || "").trim())
    .map((p) => {
      const price = parseFloat(p.price);
      return {
        name: String(p.name).trim().slice(0, 150),
        category: p.category ? String(p.category).trim() : "",
        description: p.description ? String(p.description).slice(0, 1000) : "",
        price: Number.isNaN(price) || price < 0 ? null : price,
        unit_key: unitsByKey.has(p.unit_key) ? p.unit_key : "pieces",
      };
    });
}

const EXTRACTION_PROMPT = [
  "Eres un OCR especializado en listas de precios y catálogos de productos de tiendas de abarrotes.",
  'Devuelve EXCLUSIVAMENTE un JSON: {"text":"...","detected":true|false}.',
  "Si la imagen no contiene texto legible, devuelve detected=false y text vacío.",
  "Conserva nombres y precios tal como aparecen, un producto por línea dentro de text.",
].join("\n");

async function extractTextFromImage(buffer, mimeType) {
  const raw = await callGemini(EXTRACTION_PROMPT, [
    { inlineData: { mimeType: mimeType || "image/jpeg", data: buffer.toString("base64") } },
    { text: "Extrae todo el texto visible de esta imagen." },
  ]);
  const parsed = parseJson(raw);
  const text = String(parsed?.text || "").trim();
  return { text, detected: parsed ? parsed.detected !== false && Boolean(text) : Boolean(text) };
}

export { isConfigured, parseCatalog, extractTextFromImage, MODEL };
export default { isConfigured, parseCatalog, extractTextFromImage, MODEL };
