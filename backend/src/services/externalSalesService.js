import { parse } from "csv-parse/sync";
import externalSalesRepo, { CHANNELS } from "../repositories/externalSalesRepository.js";
import businessRepo from "../repositories/businessRepository.js";
import { NotFoundError, ValidationError } from "../errors/AppError.js";
import { round2 } from "../../helpers/analytics.js";

const MAX_ROWS = 5000;
const MAX_BYTES = 5 * 1024 * 1024;

const CHANNEL_ALIASES = {
  whatsapp: "whatsapp",
  wa: "whatsapp",
  telefono: "phone",
  teléfono: "phone",
  phone: "phone",
  llamada: "phone",
  instagram: "instagram",
  ig: "instagram",
  facebook: "facebook",
  fb: "facebook",
  otro: "other",
  other: "other",
};

const HEADER_ALIASES = {
  fecha: "fecha",
  date: "fecha",
  negocio: "negocio",
  business: "negocio",
  negocio_slug: "negocio",
  canal: "canal",
  channel: "canal",
  monto: "monto",
  amount: "monto",
  total: "monto",
  costo: "costo",
  cost: "costo",
  descripcion: "descripcion",
  descripción: "descripcion",
  description: "descripcion",
  cliente: "cliente",
  customer: "cliente",
  telefono: "telefono",
  teléfono: "telefono",
  phone: "telefono",
  notas: "notas",
  notes: "notas",
  referencia: "referencia",
  reference: "referencia",
  articulos: "articulos",
  artículos: "articulos",
  items: "articulos",
};

const normalizeHeader = (value) => {
  const key = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
  return HEADER_ALIASES[key] || key;
};

const normalizeDate = (value) => {
  const text = String(value || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const date = new Date(`${text}T00:00:00Z`);
    return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text
      ? null
      : text;
  }
  const match = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return null;
  const [, day, month, year] = match;
  const result = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const date = new Date(`${result}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== result
    ? null
    : result;
};

const parseMoney = (value) => {
  if (value === undefined || value === null || value === "") return 0;
  const parsed = Number(String(value).replace(/,/g, "").replace(/\$/g, "").trim());
  return Number.isFinite(parsed) ? round2(parsed) : null;
};

const normalizeChannel = (value) => {
  if (!value) return "whatsapp";
  const key = String(value).trim().toLowerCase();
  return CHANNEL_ALIASES[key] || null;
};

const normalizeText = (value, max) => {
  const text = String(value || "").trim();
  if (!text) return null;
  return text.slice(0, max);
};

const normalizePayload = (body = {}) => {
  const saleDate = normalizeDate(body.sale_date || body.fecha);
  if (!saleDate) {
    throw new ValidationError("La fecha es requerida (YYYY-MM-DD)", "invalid_sale_date");
  }
  const amount = parseMoney(body.amount ?? body.monto);
  if (amount === null || amount <= 0) {
    throw new ValidationError("El monto debe ser mayor a 0", "invalid_amount");
  }
  const cost = parseMoney(body.cost ?? body.costo);
  if (cost === null || cost < 0) {
    throw new ValidationError("El costo no puede ser negativo", "invalid_cost");
  }
  const channel = normalizeChannel(body.channel ?? body.canal);
  if (!channel) {
    throw new ValidationError(
      `El canal debe ser uno de: ${CHANNELS.join(", ")}`,
      "invalid_channel"
    );
  }
  const items = body.items_count ?? body.articulos;
  let itemsCount = null;
  if (items !== undefined && items !== null && items !== "") {
    const parsed = parseInt(items, 10);
    if (!Number.isInteger(parsed) || parsed < 0) {
      throw new ValidationError("Los artículos deben ser un entero positivo", "invalid_items");
    }
    itemsCount = parsed;
  }
  const businessId = body.business_id ?? body.businessId;
  let normalizedBusinessId = null;
  if (businessId !== undefined && businessId !== null && businessId !== "") {
    const parsed = parseInt(businessId, 10);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      throw new ValidationError("El negocio no es válido", "invalid_business");
    }
    normalizedBusinessId = parsed;
  }

  return {
    business_id: normalizedBusinessId,
    channel,
    sale_date: saleDate,
    amount,
    cost,
    items_count: itemsCount,
    customer_name: normalizeText(body.customer_name ?? body.cliente, 120),
    customer_phone: normalizeText(body.customer_phone ?? body.telefono, 30),
    description: normalizeText(body.description ?? body.descripcion, 1000),
    notes: normalizeText(body.notes ?? body.notas, 1000),
    reference: normalizeText(body.reference ?? body.referencia, 120),
  };
};

const validateBusiness = async (db, businessId) => {
  if (!businessId) return;
  const business = await businessRepo.findById(db, businessId);
  if (!business) throw new ValidationError("El negocio no existe", "business_not_found");
};

const list = async (db, filters, { limit = 50, offset = 0 } = {}) => {
  if (filters.channel && !CHANNELS.includes(filters.channel)) {
    throw new ValidationError("Canal inválido", "invalid_channel");
  }
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);
  const [rows, total, summary] = await Promise.all([
    externalSalesRepo.list(db, filters, { limit: safeLimit, offset: safeOffset }),
    externalSalesRepo.count(db, filters),
    externalSalesRepo.summary(db, filters),
  ]);
  return {
    sales: rows,
    total,
    limit: safeLimit,
    offset: safeOffset,
    has_more: safeOffset + rows.length < total,
    summary,
  };
};

const create = async (db, body, user) => {
  const payload = normalizePayload(body);
  await validateBusiness(db, payload.business_id);
  return externalSalesRepo.create(db, { ...payload, created_by: user?.uid, source: "manual" });
};

const update = async (db, id, body) => {
  const payload = normalizePayload(body);
  await validateBusiness(db, payload.business_id);
  const sale = await externalSalesRepo.update(db, id, payload);
  if (!sale) throw new NotFoundError("Venta externa no encontrada");
  return sale;
};

const remove = async (db, id) => {
  const sale = await externalSalesRepo.remove(db, id);
  if (!sale) throw new NotFoundError("Venta externa no encontrada");
  return sale;
};

const businessIndex = async (db) => {
  const businesses = await businessRepo.findAll(db);
  const bySlug = new Map();
  const byName = new Map();
  for (const business of businesses) {
    bySlug.set(String(business.slug).toLowerCase(), business);
    const name = String(business.name || "").trim().toLowerCase();
    if (!name) continue;
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name).push(business);
  }
  return { bySlug, byName };
};

const resolveBusiness = (index, value) => {
  const text = String(value || "").trim().toLowerCase();
  if (!text) return { business: null };
  const bySlug = index.bySlug.get(text);
  if (bySlug) return { business: bySlug };
  const byName = index.byName.get(text);
  if (byName?.length === 1) return { business: byName[0] };
  if (byName?.length > 1) return { error: "Hay más de un negocio con ese nombre; usa el slug" };
  return { error: `No existe el negocio "${value}"` };
};

const parseCsv = async (db, buffer) => {
  if (!buffer?.length) throw new ValidationError("El archivo CSV está vacío", "empty_csv");
  if (buffer.length > MAX_BYTES) {
    throw new ValidationError("El archivo supera 5 MB", "csv_too_large");
  }

  let records;
  try {
    records = parse(buffer, {
      columns: (header) => header.map(normalizeHeader),
      skip_empty_lines: true,
      trim: true,
      bom: true,
      relax_column_count: true,
    });
  } catch {
    throw new ValidationError("No se pudo leer el CSV", "invalid_csv");
  }

  if (!records.length) throw new ValidationError("El CSV no tiene filas", "empty_csv");
  if (records.length > MAX_ROWS) {
    throw new ValidationError(`El CSV supera ${MAX_ROWS} filas`, "too_many_rows");
  }

  const index = await businessIndex(db);
  const valid = [];
  const errors = [];

  records.forEach((record, rowIndex) => {
    const row = rowIndex + 2;
    try {
      const saleDate = normalizeDate(record.fecha);
      if (!saleDate) throw new Error("fecha inválida (usa YYYY-MM-DD)");
      const amount = parseMoney(record.monto);
      if (amount === null || amount <= 0) throw new Error("monto inválido");
      const cost = parseMoney(record.costo);
      if (cost === null || cost < 0) throw new Error("costo inválido");
      const channel = normalizeChannel(record.canal);
      if (!channel) throw new Error("canal inválido");
      const { business, error } = resolveBusiness(index, record.negocio);
      if (error) throw new Error(error);
      let itemsCount = null;
      if (record.articulos) {
        const parsed = parseInt(record.articulos, 10);
        if (!Number.isInteger(parsed) || parsed < 0) throw new Error("artículos inválidos");
        itemsCount = parsed;
      }
      valid.push({
        business_id: business?.id || null,
        channel,
        sale_date: saleDate,
        amount,
        cost,
        items_count: itemsCount,
        customer_name: normalizeText(record.cliente, 120),
        customer_phone: normalizeText(record.telefono, 30),
        description: normalizeText(record.descripcion, 1000),
        notes: normalizeText(record.notas, 1000),
        reference: normalizeText(record.referencia, 120),
      });
    } catch (err) {
      errors.push({ row, message: err.message });
    }
  });

  return { valid, errors, total: records.length };
};

const bulkCreate = async (tx, rows, user) =>
  externalSalesRepo.bulkInsert(
    tx,
    rows.map((row) => ({ ...row, created_by: user?.uid }))
  );

export {
  CHANNELS,
  list,
  create,
  update,
  remove,
  parseCsv,
  bulkCreate,
  normalizePayload,
};
export default {
  CHANNELS,
  list,
  create,
  update,
  remove,
  parseCsv,
  bulkCreate,
  normalizePayload,
};
