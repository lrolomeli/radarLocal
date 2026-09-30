import { parse } from "csv-parse/sync";
import productRepo from "../repositories/productRepository.js";
import categoryRepo from "../repositories/categoryRepository.js";
import unitRepo from "../repositories/unitRepository.js";
import catalogRepo from "../repositories/catalogRepository.js";
import groupingRepo from "../repositories/groupingRepository.js";
import { saveImageFile } from "../../helpers/images.js";

const MAX_NAME = 150;
const MAX_DESCRIPTION = 1000;
const MAX_SKU = 100;

const toBool = (value, fallback = true) => {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  return !["false", "0", "no", "off", "n"].includes(String(value).trim().toLowerCase());
};

const toPrice = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const n = parseFloat(String(value).replace(/[^0-9.,-]/g, "").replace(",", "."));
  return Number.isNaN(n) ? null : n;
};

const toStock = (value) => {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

async function resolveUnitKey(db, value) {
  if (!value) return "pieces";
  const raw = String(value).trim();
  const byKey = await unitRepo.findByKey(db, raw.toLowerCase());
  if (byKey) return byKey.key;
  const units = await unitRepo.findAll(db);
  const match = units.find(
    (u) =>
      u.name.toLowerCase() === raw.toLowerCase() ||
      u.short_label.toLowerCase() === raw.toLowerCase()
  );
  return match ? match.key : null;
}

async function validatePayload(db, businessId, body, { partial = false } = {}) {
  if (!partial || body.name !== undefined) {
    const name = String(body.name ?? "").trim();
    if (!name) return "El nombre es requerido";
    if (name.length > MAX_NAME) return `El nombre no puede exceder ${MAX_NAME} caracteres`;
  }
  if (!partial || body.price !== undefined) {
    const price = toPrice(body.price);
    if (price === null || price < 0) return "El precio es inválido";
  }
  if (body.description !== undefined && String(body.description).length > MAX_DESCRIPTION) {
    return `La descripción no puede exceder ${MAX_DESCRIPTION} caracteres`;
  }
  if (body.sku !== undefined && body.sku !== null && String(body.sku).length > MAX_SKU) {
    return `El SKU no puede exceder ${MAX_SKU} caracteres`;
  }
  if (body.stock !== undefined && body.stock !== null && body.stock !== "") {
    const stock = Number(body.stock);
    if (!Number.isFinite(stock) || stock < 0) return "El stock es inválido";
  }
  if (body.unit_key !== undefined && body.unit_key !== null) {
    const unit = await unitRepo.findByKey(db, body.unit_key);
    if (!unit) return "Unidad de venta inválida";
  }
  if (body.category_id !== undefined && body.category_id !== null && body.category_id !== "") {
    const category = await categoryRepo.findById(db, body.category_id, businessId);
    if (!category) return "La categoría no pertenece a este negocio";
  }
  if (body.grouping_id !== undefined && body.grouping_id !== null && body.grouping_id !== "") {
    const grouping = await groupingRepo.findById(db, body.grouping_id, businessId);
    if (!grouping) return "El agrupador no pertenece a este negocio";
  }
  return null;
}

const parseOptions = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

const cleanFields = (body) => {
  const fields = {};
  if (body.name !== undefined) fields.name = String(body.name).trim();
  if (body.description !== undefined) fields.description = String(body.description || "");
  if (body.sku !== undefined) fields.sku = body.sku ? String(body.sku).trim() : null;
  if (body.price !== undefined) fields.price = toPrice(body.price);
  if (body.unit_key !== undefined) fields.unit_key = body.unit_key || "pieces";
  if (body.image !== undefined) fields.image = body.image || null;
  if (body.images !== undefined) fields.images = body.images;
  if (body.available !== undefined) fields.available = toBool(body.available, true);
  if (body.is_featured !== undefined) fields.is_featured = toBool(body.is_featured, false);
  if (body.stock !== undefined) fields.stock = toStock(body.stock);
  if (body.category_id !== undefined) {
    fields.category_id =
      body.category_id === null || body.category_id === "" ? null : parseInt(body.category_id, 10);
  }
  if (body.grouping_id !== undefined) {
    fields.grouping_id =
      body.grouping_id === null || body.grouping_id === "" ? null : parseInt(body.grouping_id, 10);
  }
  return fields;
};

async function createProduct(db, business, body, file) {
  const invalid = await validatePayload(db, business.id, body);
  if (invalid) return { error: invalid };

  const fields = cleanFields(body);
  fields.name = String(body.name).trim();
  fields.price = toPrice(body.price);
  if (file) fields.image = await saveImageFile(file, business.slug, "productos");

  const product = await productRepo.create(db, business.id, fields);
  await productRepo.replaceOptions(db, product.id, parseOptions(body.options));
  const options = await productRepo.findOptionsByProductId(db, product.id);
  return { product: { ...product, options } };
}

async function updateProduct(db, business, id, body, file) {
  const existing = await productRepo.findById(db, id, business.id);
  if (!existing) return { notFound: true };

  const invalid = await validatePayload(db, business.id, body, { partial: true });
  if (invalid) return { error: invalid };

  const fields = cleanFields(body);
  if (file) fields.image = await saveImageFile(file, business.slug, "productos");
  delete fields.catalog_id;

  const product = await productRepo.update(db, id, business.id, fields);
  if (body.options !== undefined) {
    await productRepo.replaceOptions(db, id, parseOptions(body.options));
  }
  return { product };
}

async function importFromCatalog(db, business, items) {
  if (!Array.isArray(items) || !items.length) return { error: "No se enviaron productos" };

  const already = await productRepo.listCatalogIds(db, business.id);
  const created = [];
  const skipped = [];

  for (const item of items) {
    const catalogId = parseInt(item.catalog_product_id ?? item.id, 10);
    if (!catalogId || already.has(catalogId)) {
      skipped.push(catalogId || null);
      continue;
    }
    const template = await catalogRepo.findById(db, catalogId);
    if (!template || template.active === false) {
      skipped.push(catalogId);
      continue;
    }
    const category = template.category_name
      ? await categoryRepo.ensure(db, business.id, template.category_name)
      : null;
    const price = toPrice(item.price ?? template.suggested_price) ?? 0;

    const product = await productRepo.create(db, business.id, {
      name: template.name,
      description: template.description || "",
      price,
      unit_key: template.unit_key || "pieces",
      image: template.image || null,
      category_id: category ? category.id : null,
      available: true,
      catalog_id: template.id,
    });
    already.add(template.id);
    created.push(product);
  }

  return { count: created.length, skipped: skipped.length, products: created };
}

async function createBatch(db, business, items) {
  const created = [];
  const errors = [];

  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    try {
      const name = String(item.name || "").trim();
      if (!name) {
        errors.push({ index, error: "nombre vacío" });
        continue;
      }
      const price = toPrice(item.price);
      if (price === null || price < 0) {
        errors.push({ index, error: "precio inválido" });
        continue;
      }
      const unitKey = (await resolveUnitKey(db, item.unit_key)) || "pieces";
      let categoryId = null;
      if (item.category_id) {
        categoryId = parseInt(item.category_id, 10);
      } else if (item.category) {
        const category = await categoryRepo.ensure(db, business.id, item.category);
        categoryId = category ? category.id : null;
      }
      const product = await productRepo.create(db, business.id, {
        name,
        description: item.description || "",
        price,
        unit_key: unitKey,
        image: item.image || null,
        category_id: categoryId,
        available: toBool(item.available, true),
        is_featured: toBool(item.is_featured, false),
        stock: toStock(item.stock),
      });
      created.push(product);
    } catch (err) {
      errors.push({ index, error: err.code === "23505" ? "SKU duplicado" : err.message });
    }
  }

  return { count: created.length, products: created, errors };
}

const CSV_HEADERS = [
  "id",
  "name",
  "category",
  "description",
  "sku",
  "price",
  "unit_key",
  "stock",
  "available",
  "is_featured",
  "image",
];

const pick = (row, keys) => {
  for (const key of keys) if (row[key] !== undefined) return row[key];
  return undefined;
};

function parseCsvBuffer(buffer) {
  const records = parse(buffer, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    bom: true,
    relax_column_count: true,
  });
  return records.map((row) => ({
    id: pick(row, ["id"]),
    name: pick(row, ["name", "nombre"]),
    category: pick(row, ["category", "categoria", "categoría"]),
    description: pick(row, ["description", "descripcion", "descripción"]),
    sku: pick(row, ["sku"]),
    price: pick(row, ["price", "precio"]),
    unit_key: pick(row, ["unit_key", "unidad", "unit"]),
    stock: pick(row, ["stock", "inventario", "existencia", "existencias"]),
    available: pick(row, ["available", "disponible"]),
    is_featured: pick(row, ["is_featured", "destacado"]),
    image: pick(row, ["image", "imagen"]),
  }));
}

async function importCsvRows(db, business, rows) {
  const result = { created: 0, updated: 0, errors: [] };

  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];
    const line = index + 2;
    try {
      const name = String(row.name ?? "").trim();
      if (!name) {
        result.errors.push({ line, error: "nombre vacío" });
        continue;
      }
      const unitKey = await resolveUnitKey(db, row.unit_key);
      if (!unitKey) {
        result.errors.push({ line, error: `unidad inválida: ${row.unit_key}` });
        continue;
      }
      const category = row.category ? await categoryRepo.ensure(db, business.id, row.category) : null;
      const payload = {
        name,
        description: row.description || "",
        sku: row.sku ? String(row.sku).trim() : null,
        price: toPrice(row.price),
        unit_key: unitKey,
        stock: toStock(row.stock),
        available: toBool(row.available, true),
        is_featured: toBool(row.is_featured, false),
        image: row.image || null,
        category_id: category ? category.id : null,
      };
      if (payload.price === null || payload.price < 0) {
        result.errors.push({ line, error: "precio inválido" });
        continue;
      }

      const existing = row.id ? await productRepo.findById(db, row.id, business.id) : null;
      if (existing) {
        await productRepo.update(db, existing.id, business.id, payload);
        result.updated++;
      } else {
        await productRepo.create(db, business.id, payload);
        result.created++;
      }
    } catch (err) {
      if (err.code === "23505") {
        result.errors.push({ line, error: "SKU duplicado" });
      } else {
        result.errors.push({ line, error: err.message });
      }
    }
  }

  return result;
}

const escapeCsv = (value) => {
  if (value === null || value === undefined) return "";
  const str = String(value);
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};

function productsToCsv(products) {
  const lines = [CSV_HEADERS.join(",")];
  for (const p of products) {
    lines.push(
      [
        p.id,
        p.name,
        p.category_name,
        p.description,
        p.sku,
        p.price,
        p.unit_key,
        p.stock,
        p.available,
        p.is_featured,
        p.image,
      ]
        .map(escapeCsv)
        .join(",")
    );
  }
  return `${lines.join("\n")}\n`;
}

export {
  validatePayload,
  createProduct,
  updateProduct,
  importFromCatalog,
  createBatch,
  parseCsvBuffer,
  importCsvRows,
  productsToCsv,
  resolveUnitKey,
  CSV_HEADERS,
};
export default {
  validatePayload,
  createProduct,
  updateProduct,
  importFromCatalog,
  createBatch,
  parseCsvBuffer,
  importCsvRows,
  productsToCsv,
  resolveUnitKey,
  CSV_HEADERS,
};
