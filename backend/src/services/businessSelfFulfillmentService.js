import { ConflictError, NotFoundError } from "../errors/AppError.js";
import businessRepo from "../repositories/businessRepository.js";
import { publish } from "./eventsService.js";

const PUBLISH_EVENTS = {
  requested: "business_self_fulfillment_requested",
  approved: "business_self_fulfillment_approved",
  rejected: "business_self_fulfillment_rejected",
  suspended: "business_self_fulfillment_suspended",
  restored: "business_self_fulfillment_restored",
};

function businessSummary(business) {
  return { id: business.id, name: business.name, slug: business.slug };
}

async function request(db, businessId, actorUid) {
  const business = await businessRepo.findById(db, businessId);
  if (!business) throw new NotFoundError("Negocio no encontrado");
  if (business.self_fulfillment_status === "requested") {
    throw new ConflictError("La solicitud ya está pendiente", "self_fulfillment_requested");
  }
  if (business.self_fulfillment_status !== "disabled") {
    throw new ConflictError(
      "El negocio ya tiene permiso o está suspendido",
      "self_fulfillment_not_available"
    );
  }
  const { rows } = await db(
    `UPDATE businesses
     SET self_fulfillment_status = 'requested',
         self_fulfillment_requested_at = now()
     WHERE id = $1 AND self_fulfillment_status = 'disabled'
     RETURNING *`,
    [businessId]
  );
  if (!rows.length) {
    throw new ConflictError("La solicitud ya fue procesada", "self_fulfillment_not_available");
  }
  publish("super", PUBLISH_EVENTS.requested, {
    business: businessSummary(rows[0]),
    actor_uid: actorUid || null,
  });
  return rows[0];
}

async function approve(db, businessId, actorUid) {
  const { rows } = await db(
    `UPDATE businesses
     SET self_fulfillment_status = 'approved',
         self_fulfillment_approved_at = now(),
         fulfillment_suspended_reason = NULL,
         fulfillment_suspended_at = NULL
     WHERE id = $1 AND self_fulfillment_status IN ('requested', 'disabled')
     RETURNING *`,
    [businessId]
  );
  if (!rows.length) {
    const existing = await businessRepo.findById(db, businessId);
    if (!existing) throw new NotFoundError("Negocio no encontrado");
    throw new ConflictError("El negocio no está pendiente de aprobación", "self_fulfillment_not_requested");
  }
  publish(`business:${businessId}`, PUBLISH_EVENTS.approved, {
    business: businessSummary(rows[0]),
    actor_uid: actorUid || null,
  });
  return rows[0];
}

async function reject(db, businessId, actorUid) {
  const { rows } = await db(
    `UPDATE businesses
     SET self_fulfillment_status = 'disabled',
         self_fulfillment_requested_at = NULL
     WHERE id = $1 AND self_fulfillment_status = 'requested'
     RETURNING *`,
    [businessId]
  );
  if (!rows.length) {
    const existing = await businessRepo.findById(db, businessId);
    if (!existing) throw new NotFoundError("Negocio no encontrado");
    throw new ConflictError("El negocio no tiene una solicitud pendiente", "self_fulfillment_not_requested");
  }
  publish(`business:${businessId}`, PUBLISH_EVENTS.rejected, {
    business: businessSummary(rows[0]),
    actor_uid: actorUid || null,
  });
  return rows[0];
}

async function suspend(db, businessId, { reason = "manual", actorUid } = {}) {
  const { rows } = await db(
    `UPDATE businesses
     SET self_fulfillment_status = 'suspended',
         fulfillment_suspended_reason = $2,
         fulfillment_suspended_at = now()
     WHERE id = $1 AND self_fulfillment_status = 'approved'
     RETURNING *`,
    [businessId, String(reason || "manual").slice(0, 40)]
  );
  if (!rows.length) {
    const existing = await businessRepo.findById(db, businessId);
    if (!existing) throw new NotFoundError("Negocio no encontrado");
    throw new ConflictError("El negocio no tiene permiso activo", "self_fulfillment_not_active");
  }
  publish(`business:${businessId}`, PUBLISH_EVENTS.suspended, {
    business: businessSummary(rows[0]),
    reason,
    actor_uid: actorUid || null,
  });
  return rows[0];
}

async function restore(db, businessId, actorUid) {
  const { rows } = await db(
    `UPDATE businesses
     SET self_fulfillment_status = 'approved',
         fulfillment_suspended_reason = NULL,
         fulfillment_suspended_at = NULL
     WHERE id = $1 AND self_fulfillment_status = 'suspended'
     RETURNING *`,
    [businessId]
  );
  if (!rows.length) {
    const existing = await businessRepo.findById(db, businessId);
    if (!existing) throw new NotFoundError("Negocio no encontrado");
    throw new ConflictError("El negocio no está suspendido", "self_fulfillment_not_suspended");
  }
  publish(`business:${businessId}`, PUBLISH_EVENTS.restored, {
    business: businessSummary(rows[0]),
    actor_uid: actorUid || null,
  });
  return rows[0];
}

export { request, approve, reject, suspend, restore };
export default { request, approve, reject, suspend, restore };
