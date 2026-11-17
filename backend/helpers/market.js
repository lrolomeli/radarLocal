import { normalizeName } from "./places.js";

const MARKET_CATEGORIES = [
  { key: "bebidas", label: "Bebidas" },
  { key: "lacteos", label: "Lácteos" },
  { key: "despensa", label: "Despensa" },
  { key: "frutas-verduras", label: "Frutas y verduras" },
  { key: "carnes", label: "Carnes" },
  { key: "panaderia", label: "Panadería" },
  { key: "snacks", label: "Snacks" },
  { key: "limpieza", label: "Limpieza" },
  { key: "cuidado-personal", label: "Cuidado personal" },
  { key: "otros", label: "Otros" },
];

const MARKET_CATEGORY_KEYS = new Set(MARKET_CATEGORIES.map((category) => category.key));

function normalizeProductName(name = "") {
  return normalizeName(name);
}

function isValidMarketCategory(category) {
  if (category === undefined || category === null || category === "") return true;
  return MARKET_CATEGORY_KEYS.has(String(category));
}

function isValidPurchasedAt(value) {
  if (value === undefined || value === null || value === "") return true;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const now = Date.now();
  const oneDay = 24 * 60 * 60 * 1000;
  const oneYear = 365 * oneDay;
  return date.getTime() <= now + oneDay && date.getTime() >= now - oneYear;
}

export {
  MARKET_CATEGORIES,
  MARKET_CATEGORY_KEYS,
  normalizeProductName,
  isValidMarketCategory,
  isValidPurchasedAt,
};
export default {
  MARKET_CATEGORIES,
  MARKET_CATEGORY_KEYS,
  normalizeProductName,
  isValidMarketCategory,
  isValidPurchasedAt,
};
