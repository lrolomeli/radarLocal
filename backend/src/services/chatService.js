import { publish } from "./eventsService.js";
import { isBusinessAdmin } from "./orderAccess.js";
import chatRepository from "../repositories/chatRepository.js";
import orderRepository from "../repositories/orderRepository.js";
import orderRequestRepository from "../repositories/orderRequestRepository.js";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../errors/AppError.js";

const MAX_MESSAGE = 1000;
const ACTIVE_ORDER_STATUSES = new Set([
  "pending",
  "accepted",
  "at_store",
  "on_the_way",
  "arrived",
]);

const isOrderOpen = (status) => ACTIVE_ORDER_STATUSES.has(status);
const isRequestOpen = (status) => status === "pending";

function roleFor({ isSuper, isBusiness, isOwner }) {
  if (isSuper) return "super";
  if (isBusiness) return "business";
  if (isOwner) return "customer";
  return null;
}

async function isSuperAdmin(db, uid) {
  const { rows } = await db("SELECT is_super_admin FROM users WHERE uid = $1", [uid]);
  return Boolean(rows[0]?.is_super_admin);
}

function parseMessage(value) {
  const body = String(value ?? "").trim();
  if (!body) throw new ValidationError("Escribe un mensaje", "chat_message_required");
  if (body.length > MAX_MESSAGE) {
    throw new ValidationError(
      `El mensaje no puede pasar de ${MAX_MESSAGE} caracteres`,
      "chat_message_too_long"
    );
  }
  return body;
}

function parseReference(payload) {
  const type = String(payload?.type || "").trim();
  const referenceId = parseInt(payload?.reference_id, 10);
  if (!["order", "order_request"].includes(type) || !referenceId) {
    throw new ValidationError("Referencia de chat inválida", "invalid_chat_reference");
  }
  return { type, referenceId };
}

function serializeMessage(row) {
  return {
    id: row.id,
    thread_id: row.thread_id,
    sender_uid: row.sender_uid,
    sender_role: row.sender_role,
    sender_name:
      [row.sender_first_name, row.sender_last_name].filter(Boolean).join(" ") || null,
    body: row.body,
    created_at: row.created_at,
  };
}

function serializeThread(row) {
  const isOrder = row.thread_type === "order";
  const status = isOrder ? row.order_status : row.request_status;
  return {
    id: row.id,
    type: row.thread_type,
    reference_id: row.reference_id,
    reference_number: isOrder ? row.order_number : row.request_number,
    status,
    is_open: isOrder ? isOrderOpen(status) : isRequestOpen(status),
    business: {
      id: row.business_id,
      name: row.business_name,
      slug: row.business_slug,
      logo: row.business_logo,
    },
    customer: {
      uid: row.customer_id,
      name:
        [row.customer_first_name, row.customer_last_name].filter(Boolean).join(" ") ||
        row.customer_email ||
        row.customer_phone ||
        "Cliente",
      email: row.customer_email,
      phone: row.customer_phone,
    },
    updated_at: row.updated_at,
  };
}

function serializeInboxItem(row) {
  return {
    ...serializeThread(row),
    unread_count: Number(row.unread_count) || 0,
    last_message: row.last_message_at
      ? {
          body: row.last_message_body,
          sender_role: row.last_message_sender_role,
          created_at: row.last_message_at,
        }
      : null,
  };
}

async function loadReference(db, type, referenceId) {
  if (type === "order") {
    const order = await orderRepository.findById(db, referenceId);
    if (!order) throw new NotFoundError("Pedido no encontrado");
    return {
      type,
      referenceId,
      businessId: order.business_id,
      customerId: order.user_id,
      request: null,
    };
  }

  const request = await orderRequestRepository.findById(db, referenceId);
  if (!request) throw new NotFoundError("Solicitud no encontrada");
  return {
    type,
    referenceId,
    businessId: request.business_id,
    customerId: request.user_id,
    request,
  };
}

async function resolveThreadForReference(db, user, payload) {
  const { type, referenceId } = parseReference(payload);
  const reference = await loadReference(db, type, referenceId);

  const [isSuper, isBusiness] = await Promise.all([
    isSuperAdmin(db, user.uid),
    isBusinessAdmin(db, user.uid, reference.businessId),
  ]);
  const isOwner = reference.customerId === user.uid;
  if (!isSuper && !isBusiness && !isOwner) {
    throw new ForbiddenError("No tienes acceso a este chat", "forbidden");
  }

  const thread = await chatRepository.ensureThread(db, {
    type,
    referenceId,
    businessId: reference.businessId,
    customerId: reference.customerId,
  });

  if (type === "order_request" && reference.request) {
    await chatRepository.seedOrderRequestThread(db, reference.request);
  }

  const context = await chatRepository.findThreadContext(db, thread.id);
  return {
    thread: serializeThread(context),
    role: roleFor({ isSuper, isBusiness, isOwner }),
  };
}

async function loadThreadAccess(db, user, threadId) {
  const id = parseInt(threadId, 10);
  if (!id) throw new ValidationError("Chat inválido", "invalid_chat_thread");

  const thread = await chatRepository.findThreadById(db, id);
  if (!thread) throw new NotFoundError("Chat no encontrado", "chat_not_found");

  const [isSuper, isBusiness] = await Promise.all([
    isSuperAdmin(db, user.uid),
    isBusinessAdmin(db, user.uid, thread.business_id),
  ]);
  const isOwner = thread.customer_id === user.uid;
  if (!isSuper && !isBusiness && !isOwner) {
    throw new ForbiddenError("No tienes acceso a este chat", "forbidden");
  }

  const context = await chatRepository.findThreadContext(db, thread.id);
  return {
    thread,
    context,
    role: roleFor({ isSuper, isBusiness, isOwner }),
    isSuper,
    isBusiness,
    isOwner,
  };
}

async function getMessages(db, user, threadId) {
  const access = await loadThreadAccess(db, user, threadId);
  const messages = await chatRepository.listMessages(db, access.thread.id);
  return {
    thread: serializeThread(access.context),
    messages: messages.map(serializeMessage),
  };
}

async function sendMessage(db, user, threadId, payload) {
  const access = await loadThreadAccess(db, user, threadId);
  const thread = serializeThread(access.context);
  if (!thread.is_open) {
    throw new ConflictError(
      "Este chat ya está cerrado porque el pedido o la solicitud ya no está activo",
      "chat_closed"
    );
  }

  const body = parseMessage(payload?.body);
  const message = await chatRepository.createMessage(db, {
    threadId: access.thread.id,
    senderUid: user.uid,
    senderRole: access.role,
    body,
  });
  const serialized = serializeMessage(message);

  publish(
    ["super", `business:${access.context.business_id}`, `user:${access.context.customer_id}`],
    "chat_message",
    {
      thread: {
        id: access.thread.id,
        type: access.thread.thread_type,
        reference_id: access.thread.reference_id,
        business_id: access.thread.business_id,
        customer_id: access.thread.customer_id,
      },
      message: serialized,
    }
  );

  return serialized;
}

async function markRead(db, user, threadId) {
  const access = await loadThreadAccess(db, user, threadId);
  await chatRepository.markRead(db, access.thread.id, user.uid);
  return { ok: true };
}

async function resolveFilter(db, user, { scope = null, businessId = null } = {}) {
  const isSuper = await isSuperAdmin(db, user.uid);
  const normalizedScope = ["client", "business"].includes(scope) ? scope : null;
  const parsedBusinessId = businessId ? parseInt(businessId, 10) : null;

  if (businessId && !parsedBusinessId) {
    throw new ValidationError("Negocio inválido", "invalid_business");
  }

  if (normalizedScope === "business") {
    if (!parsedBusinessId) {
      throw new ValidationError("El negocio es requerido", "business_required");
    }
    if (!isSuper && !(await isBusinessAdmin(db, user.uid, parsedBusinessId))) {
      throw new ForbiddenError(
        "No tienes acceso a los mensajes de este negocio",
        "forbidden"
      );
    }
    return { userId: user.uid, businessId: parsedBusinessId, isSuper: false };
  }

  if (normalizedScope === "client") {
    return { userId: user.uid, businessId: null, isSuper: false };
  }

  if (isSuper) {
    return { userId: user.uid, businessId: parsedBusinessId, isSuper: true };
  }

  if (parsedBusinessId) {
    if (!(await isBusinessAdmin(db, user.uid, parsedBusinessId))) {
      throw new ForbiddenError(
        "No tienes acceso a los mensajes de este negocio",
        "forbidden"
      );
    }
    return { userId: user.uid, businessId: parsedBusinessId, isSuper: false };
  }

  return { userId: user.uid, businessId: null, isSuper: false };
}

async function listInbox(db, user, options = {}) {
  const filter = await resolveFilter(db, user, options);
  const rows = await chatRepository.listInbox(db, filter);
  return rows.map(serializeInboxItem);
}

async function getUnread(db, user, options = {}) {
  const filter = await resolveFilter(db, user, options);
  const rows = await chatRepository.unreadMap(db, filter);
  const orders = {};
  const orderRequests = {};
  let total = 0;

  for (const row of rows) {
    const count = Number(row.unread_count) || 0;
    if (!count) continue;
    total += count;
    if (row.thread_type === "order") orders[row.reference_id] = count;
    else orderRequests[row.reference_id] = count;
  }

  return { total, orders, order_requests: orderRequests };
}

async function seedOrderRequestThread(db, request) {
  return chatRepository.seedOrderRequestThread(db, request);
}

export {
  MAX_MESSAGE,
  ACTIVE_ORDER_STATUSES,
  resolveThreadForReference,
  getMessages,
  sendMessage,
  markRead,
  listInbox,
  getUnread,
  seedOrderRequestThread,
  serializeThread,
};
export default {
  MAX_MESSAGE,
  ACTIVE_ORDER_STATUSES,
  resolveThreadForReference,
  getMessages,
  sendMessage,
  markRead,
  listInbox,
  getUnread,
  seedOrderRequestThread,
  serializeThread,
};
