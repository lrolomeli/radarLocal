import { publish } from "./eventsService.js";
import chatService from "./chatService.js";
import orderRequestNotifications from "./orderRequestNotifications.js";
import superAlerts from "./superAlerts.js";
import businessRepo from "../repositories/businessRepository.js";
import userRepo from "../repositories/userRepository.js";
import orderRequestRepo from "../repositories/orderRequestRepository.js";
import {
  ForbiddenError,
  NotFoundError,
  TooManyRequestsError,
  ValidationError,
} from "../errors/AppError.js";

const MAX_MESSAGE = 1000;
const MIN_MESSAGE = 5;
const MAX_PER_HOUR = 5;
const VALID_STATUSES = ["pending", "attended", "cancelled"];

const safeNotify = (promise) =>
  promise.catch((err) => console.error(`[order-request-notify] ${err.message}`));

function parseMessage(value) {
  const message = String(value || "").trim();
  if (!message) {
    throw new ValidationError("Escribe lo que necesitas", "order_request_message_required");
  }
  if (message.length < MIN_MESSAGE) {
    throw new ValidationError(
      "Escribe un poco más de detalle para que el negocio pueda ayudarte",
      "order_request_message_too_short"
    );
  }
  if (message.length > MAX_MESSAGE) {
    throw new ValidationError(
      `La solicitud no puede pasar de ${MAX_MESSAGE} caracteres`,
      "order_request_message_too_long"
    );
  }
  return message;
}

async function loadBusiness(db, businessId) {
  const business = await businessRepo.findById(db, businessId);
  if (!business || !business.active) throw new NotFoundError("Negocio no encontrado");
  if (business.commission_blocked) {
    throw new ForbiddenError(
      "El negocio tiene una comisión pendiente de pago",
      "business_commission_blocked"
    );
  }
  if (business.orders_paused) {
    throw new ForbiddenError(
      "El negocio no está aceptando pedidos por ahora. Pronto estaremos de vuelta.",
      "orders_paused"
    );
  }
  return business;
}

function serializeRequest(row, { includeInternal = false } = {}) {
  if (!row) return null;
  const data = {
    id: row.id,
    request_number: row.request_number,
    status: row.status,
    message: row.message,
    business_id: row.business_id,
    user_id: row.user_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
    handled_at: row.handled_at || null,
    business: {
      id: row.business_id,
      name: row.business_name || null,
      slug: row.business_slug || null,
      logo: row.business_logo || null,
    },
    client: {
      first_name: row.client_first_name || null,
      last_name: row.client_last_name || null,
      phone: row.contact_phone || row.client_phone || null,
    },
  };
  if (includeInternal) {
    data.internal_note = row.internal_note || null;
    data.handled_by = row.handled_by || null;
    data.handled_by_name =
      [row.handled_first_name, row.handled_last_name].filter(Boolean).join(" ") || null;
  }
  return data;
}

const channelsFor = (request) => [
  "super",
  `business:${request.business_id}`,
  `user:${request.user_id}`,
];

const emit = (request, event) => publish(channelsFor(request), event, { request });

async function create(db, tx, user, payload) {
  const businessId = parseInt(payload?.business_id, 10);
  if (!businessId) throw new ValidationError("El negocio es requerido", "business_required");

  const message = parseMessage(payload?.message);
  const business = await loadBusiness(db, businessId);

  const recent = await orderRequestRepo.countRecentByUser(db, user.uid, 60);
  if (recent >= MAX_PER_HOUR) {
    throw new TooManyRequestsError(
      "Enviaste varias solicitudes en la última hora. Intenta de nuevo más tarde.",
      "too_many_requests"
    );
  }

  const account = await userRepo.findByUid(db, user.uid);
  const created = await tx(async (q) =>
    orderRequestRepo.createRequest(q, {
      user_id: user.uid,
      business_id: business.id,
      message,
      contact_phone: account?.phone || null,
    })
  );

  try {
    await chatService.seedOrderRequestThread(db, created);
  } catch (err) {
    console.error(`[order-request-chat] ${err.message}`);
  }

  const full = await orderRequestRepo.findById(db, created.id);
  const serialized = serializeRequest(full);
  emit(serialized, "order_request_created");

  await safeNotify(orderRequestNotifications.notifyOrderRequestCreated(db, full));
  await safeNotify(superAlerts.notifyOrderRequestCreated(db, full));

  return serialized;
}

async function listMine(db, user) {
  const rows = await orderRequestRepo.findByUser(db, user.uid);
  return rows.map((row) => serializeRequest(row));
}

async function listForBusiness(db, businessId, query = {}) {
  const status = VALID_STATUSES.includes(query.status) ? query.status : undefined;
  const rows = await orderRequestRepo.findByBusiness(db, businessId, { status });
  return rows.map((row) => serializeRequest(row, { includeInternal: true }));
}

async function listForSuper(db, query = {}) {
  const status = VALID_STATUSES.includes(query.status) ? query.status : undefined;
  const businessId = parseInt(query.business_id, 10) || undefined;
  const q = String(query.q || "").trim() || undefined;
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
  const offset = Math.max(parseInt(query.offset, 10) || 0, 0);

  const filters = { status, businessId, q };
  const [rows, total] = await Promise.all([
    orderRequestRepo.findForSuper(db, { ...filters, limit, offset }),
    orderRequestRepo.countForSuper(db, filters),
  ]);

  return {
    requests: rows.map((row) => serializeRequest(row, { includeInternal: true })),
    total,
    limit,
    offset,
    has_more: offset + rows.length < total,
  };
}

async function updateStatus(db, user, requestId, payload, { businessId = null } = {}) {
  const request = await orderRequestRepo.findById(db, requestId);
  if (!request || (businessId && request.business_id !== businessId)) {
    throw new NotFoundError("Solicitud no encontrada", "order_request_not_found");
  }

  const status = String(payload?.status || "").trim();
  if (!VALID_STATUSES.includes(status)) {
    throw new ValidationError("Estado inválido", "order_request_invalid_status");
  }

  const note =
    payload?.internal_note === undefined
      ? request.internal_note
      : String(payload.internal_note || "").trim().slice(0, MAX_MESSAGE);

  const updated = await orderRequestRepo.updateStatus(db, request.id, {
    status,
    internalNote: note || null,
    handledBy: status === "pending" ? null : user.uid,
    handledAt: status === "pending" ? null : new Date(),
  });

  const full = await orderRequestRepo.findById(db, updated.id);
  emit(serializeRequest(full), "order_request_updated");
  return serializeRequest(full, { includeInternal: true });
}

async function pendingCountForBusiness(db, businessId) {
  return orderRequestRepo.countPendingForBusiness(db, businessId);
}

async function pendingCountForSuper(db) {
  return orderRequestRepo.countPendingForSuper(db);
}

export {
  create,
  listMine,
  listForBusiness,
  listForSuper,
  updateStatus,
  pendingCountForBusiness,
  pendingCountForSuper,
  serializeRequest,
  MAX_MESSAGE,
};
export default {
  create,
  listMine,
  listForBusiness,
  listForSuper,
  updateStatus,
  pendingCountForBusiness,
  pendingCountForSuper,
  serializeRequest,
  MAX_MESSAGE,
};
