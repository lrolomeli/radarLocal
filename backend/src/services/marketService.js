import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  TooManyRequestsError,
  ValidationError,
} from "../errors/AppError.js";
import { haversine } from "../../helpers/distance.js";
import { isValidCoord } from "../../helpers/places.js";
import {
  isValidMarketCategory,
  isValidPurchasedAt,
  normalizeProductName,
} from "../../helpers/market.js";
import marketRepository from "../repositories/marketRepository.js";

const DAILY_LIMIT = 20;

function pagination(query = {}, { defaultLimit = 20, maxLimit = 50 } = {}) {
  const limit = Math.min(Math.max(Number(query.limit) || defaultLimit, 1), maxLimit);
  const offset = Math.max(Number(query.offset) || 0, 0);
  return { limit, offset };
}

async function assertVerifiedProfile(query, userId) {
  const { rows } = await query(
    `SELECT phone_verified, first_name, last_name, strikes, created_at
     FROM users
     WHERE uid = $1`,
    [userId]
  );
  if (!rows.length) throw new NotFoundError("Usuario no encontrado", "user_not_found");
  const user = rows[0];

  if (!user.phone_verified) {
    throw new ForbiddenError(
      "Verifica tu teléfono para registrar compras",
      "phone_not_verified"
    );
  }
  if (!String(user.first_name || "").trim() || !String(user.last_name || "").trim()) {
    throw new ForbiddenError(
      "Completa tu nombre y apellido para registrar compras",
      "profile_incomplete"
    );
  }
  const ageMs = Date.now() - new Date(user.created_at).getTime();
  if (ageMs < 7 * 24 * 60 * 60 * 1000) {
    throw new ForbiddenError(
      "Tu cuenta debe tener al menos 7 días para registrar compras",
      "account_too_new"
    );
  }
  if (Number(user.strikes) > 0) {
    throw new ForbiddenError(
      "Tu cuenta tiene reportes válidos; no puedes registrar compras",
      "account_strikes"
    );
  }

  return user;
}

async function getFeed(query, params = {}) {
  const { limit, offset } = pagination(params);
  const rows = await marketRepository.findFeed(query, { limit, offset });
  return rows.map((row) => marketRepository.serializePurchase(row));
}

async function getMine(query, userId, params = {}) {
  const { limit, offset } = pagination(params, { defaultLimit: 50, maxLimit: 100 });
  const rows = await marketRepository.findMine(query, userId, { limit, offset });
  return rows.map((row) => marketRepository.serializePurchase(row));
}

async function getPublicBusiness(query, businessId) {
  const id = Number(businessId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError("Negocio inválido", "invalid_business");
  }
  const business = await marketRepository.findPublicBusiness(query, id);
  if (!business) throw new NotFoundError("Negocio no encontrado", "business_not_found");
  return business;
}

async function getBusinessPurchases(query, businessId, params = {}) {
  const business = await getPublicBusiness(query, businessId);
  const { limit, offset } = pagination(params);
  const rows = await marketRepository.findByBusiness(query, business.id, { limit, offset });
  return rows.map((row) => marketRepository.serializePurchase(row));
}

async function getBusinessStats(query, businessId) {
  const business = await getPublicBusiness(query, businessId);
  return marketRepository.businessStats(query, business.id);
}

async function getBusiness(query, businessId) {
  return getPublicBusiness(query, businessId);
}

async function searchBusinesses(query, params = {}) {
  const q = String(params.q || "").trim();
  return marketRepository.searchBusinesses(query, { q, limit: params.limit });
}

async function suggestProducts(query, params = {}) {
  const q = normalizeProductName(params.q || "");
  return marketRepository.suggestProducts(query, { q, limit: params.limit });
}

async function createPurchase(query, userId, payload = {}) {
  const businessId = Number(payload.business_id);
  if (!Number.isInteger(businessId) || businessId <= 0) {
    throw new ValidationError("Selecciona un negocio válido", "invalid_business");
  }

  const productName = String(payload.product_name || "").trim();
  if (!productName) throw new ValidationError("Escribe qué compraste", "invalid_product");
  if (productName.length > 160) {
    throw new ValidationError("El producto no puede exceder 160 caracteres", "invalid_product");
  }

  const price = Number(payload.price);
  if (!Number.isFinite(price) || price <= 0 || price > 100000) {
    throw new ValidationError("Escribe un precio válido", "invalid_price");
  }

  const category = payload.category ? String(payload.category) : null;
  if (!isValidMarketCategory(category)) {
    throw new ValidationError("Categoría inválida", "invalid_category");
  }

  let quantity = null;
  if (payload.quantity !== undefined && payload.quantity !== null && payload.quantity !== "") {
    quantity = Number(payload.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 1000000) {
      throw new ValidationError("Cantidad inválida", "invalid_quantity");
    }
  }

  const unit = payload.unit ? String(payload.unit).trim().slice(0, 20) : null;

  const purchasedAt = payload.purchased_at ? new Date(payload.purchased_at) : new Date();
  if (!isValidPurchasedAt(purchasedAt)) {
    throw new ValidationError("La fecha de compra no es válida", "invalid_purchased_at");
  }

  const notes = payload.notes ? String(payload.notes).trim().slice(0, 500) : "";
  const isAnonymous = payload.is_anonymous === true;

  let latitude = null;
  let longitude = null;
  if (payload.latitude !== undefined && payload.latitude !== null && payload.latitude !== "") {
    latitude = Number(payload.latitude);
    longitude = Number(payload.longitude);
    if (!isValidCoord(latitude, longitude)) {
      throw new ValidationError("Ubicación inválida", "invalid_location");
    }
  }

  const business = await getPublicBusiness(query, businessId);
  await assertVerifiedProfile(query, userId);

  const dailyCount = await marketRepository.countDailyPurchases(query, userId);
  if (dailyCount >= DAILY_LIMIT) {
    throw new TooManyRequestsError(
      `Puedes registrar hasta ${DAILY_LIMIT} compras por día`,
      "daily_limit"
    );
  }

  const productKey = normalizeProductName(productName);
  if (!productKey) throw new ValidationError("Escribe un producto válido", "invalid_product");

  const duplicate = await marketRepository.findDuplicate(query, {
    userId,
    businessId: business.id,
    productKey,
    price,
    purchasedAt,
  });
  if (duplicate) {
    throw new ConflictError("Ya registraste esta compra hoy", "duplicate_purchase");
  }

  let checkinDistanceM = null;
  if (
    latitude !== null &&
    longitude !== null &&
    business.latitude !== null &&
    business.longitude !== null
  ) {
    checkinDistanceM = Math.round(
      haversine(latitude, longitude, Number(business.latitude), Number(business.longitude)) * 1000
    );
  }

  const row = await marketRepository.createPurchase(query, {
    userId,
    businessId: business.id,
    productName,
    productKey,
    category,
    price,
    currency: "MXN",
    quantity,
    unit,
    purchasedAt,
    notes,
    photoUrl: null,
    latitude,
    longitude,
    checkinDistanceM,
    isAnonymous,
  });

  return marketRepository.serializePurchase(row);
}

async function reportPurchase(query, userId, purchaseId, payload = {}) {
  const id = Number(purchaseId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError("Registro inválido", "invalid_purchase");
  }
  const purchase = await marketRepository.findById(query, id);
  if (!purchase) throw new NotFoundError("Registro no encontrado", "purchase_not_found");

  const reason = String(payload.reason || "").trim();
  if (!reason) throw new ValidationError("Escribe el motivo del reporte", "invalid_reason");
  if (reason.length > 500) {
    throw new ValidationError("El motivo no puede exceder 500 caracteres", "invalid_reason");
  }

  return marketRepository.reportPurchase(query, { purchaseId: id, userId, reason });
}

export {
  DAILY_LIMIT,
  assertVerifiedProfile,
  getFeed,
  getMine,
  getBusinessPurchases,
  getBusinessStats,
  getBusiness,
  searchBusinesses,
  suggestProducts,
  createPurchase,
  reportPurchase,
};
export default {
  DAILY_LIMIT,
  assertVerifiedProfile,
  getFeed,
  getMine,
  getBusinessPurchases,
  getBusinessStats,
  getBusiness,
  searchBusinesses,
  suggestProducts,
  createPurchase,
  reportPurchase,
};
