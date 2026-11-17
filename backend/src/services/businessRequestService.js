import crypto from "crypto";
import {
  NotFoundError,
  TooManyRequestsError,
  ValidationError,
} from "../errors/AppError.js";
import { buildPlaceKey, isValidCoord } from "../../helpers/places.js";
import businessRequestRepository from "../repositories/businessRequestRepository.js";
import placeRepository from "../repositories/placeRepository.js";

const STATUSES = new Set([
  "new",
  "contacted",
  "scheduled",
  "activated",
  "rejected",
  "cancelled",
]);

const INVITE_TYPES = new Set(["business", "explorer"]);

const isPhone = (value) => /^\d{10}$/.test(String(value || ""));

async function findUser(query, userId) {
  const { rows } = await query(
    `SELECT uid, phone, phone_verified, first_name, last_name, is_super_admin
     FROM users WHERE uid = $1`,
    [userId]
  );
  return rows[0] || null;
}

function normalizeAddress(value) {
  const address = value && typeof value === "object" ? value : {};
  return {
    street: String(address.street || "").trim().slice(0, 160),
    ext_num: String(address.ext_num || "").trim().slice(0, 20),
    colonia: String(address.colonia || "").trim().slice(0, 120),
    city: String(address.city || "").trim().slice(0, 120),
    zip: String(address.zip || "").trim().slice(0, 10),
  };
}

async function createRequest(query, userId, payload = {}) {
  const user = await findUser(query, userId);
  if (!user) throw new NotFoundError("Usuario no encontrado", "user_not_found");
  if (!user.phone_verified) {
    throw new ValidationError(
      "Verifica tu teléfono para solicitar el alta de tu negocio",
      "phone_not_verified"
    );
  }

  const recent = await businessRequestRepository.countRecentByUser(query, userId);
  if (recent >= 1) {
    throw new TooManyRequestsError(
      "Solo puedes enviar una solicitud cada 24 horas",
      "request_limit"
    );
  }

  let invite = null;
  let prefill = {};
  let source = "form";
  if (payload.invite_token) {
    invite = await businessRequestRepository.findInviteByToken(
      query,
      String(payload.invite_token)
    );
    const expired = invite?.expires_at && new Date(invite.expires_at) < new Date();
    if (
      !invite ||
      invite.type !== "business" ||
      invite.uses >= invite.max_uses ||
      expired
    ) {
      throw new ValidationError("La invitación no es válida o expiró", "invalid_invite");
    }
    const used = await businessRequestRepository.incrementInviteUse(query, invite.id);
    if (!used) {
      throw new ValidationError("La invitación ya no tiene usos disponibles", "invalid_invite");
    }
    prefill = invite.prefill && typeof invite.prefill === "object" ? invite.prefill : {};
    source = "invite";
  }

  const businessName = String(payload.business_name || prefill.business_name || "").trim();
  if (businessName.length < 2) {
    throw new ValidationError("Escribe el nombre del negocio", "invalid_business_name");
  }
  if (businessName.length > 160) {
    throw new ValidationError("El nombre del negocio es muy largo", "invalid_business_name");
  }

  const category = payload.category
    ? String(payload.category).slice(0, 40)
    : prefill.category
    ? String(prefill.category).slice(0, 40)
    : null;

  const address = normalizeAddress(
    payload.address && Object.keys(payload.address).length
      ? payload.address
      : prefill.address
  );
  const neighborhood = String(
    payload.neighborhood || prefill.neighborhood || address.colonia || ""
  ).slice(0, 80);

  const contactPhone = String(payload.contact_phone || user.phone || "").replace(/\D/g, "");
  if (!isPhone(contactPhone)) {
    throw new ValidationError("Escribe un teléfono de contacto de 10 dígitos", "invalid_phone");
  }

  const notes = String(payload.notes || "").trim().slice(0, 1000);

  const latitudeValue = payload.latitude ?? prefill.latitude;
  const longitudeValue = payload.longitude ?? prefill.longitude;
  let latitude = null;
  let longitude = null;
  if (latitudeValue !== undefined && latitudeValue !== null && latitudeValue !== "") {
    latitude = Number(latitudeValue);
    longitude = Number(longitudeValue);
    if (!isValidCoord(latitude, longitude)) {
      throw new ValidationError("La ubicación no es válida", "invalid_location");
    }
  }

  let businessId = null;
  if (latitude !== null && longitude !== null) {
    const placeKey = buildPlaceKey(businessName, latitude, longitude);
    if (placeKey) {
      const candidate = await placeRepository.findByPlaceKey(query, placeKey);
      if (candidate) {
        businessId = candidate.id;
        if (source === "form") source = "community_claim";
      }
    }
  }

  const request = await businessRequestRepository.createRequest(query, {
    userId,
    businessName,
    category,
    address,
    latitude,
    longitude,
    neighborhood,
    contactPhone,
    notes,
    source,
    businessId,
  });

  return { ...request, invite_token: invite?.token || null };
}

async function listMine(query, userId) {
  return businessRequestRepository.listMine(query, userId);
}

async function listRequests(query, params = {}) {
  const status = params.status ? String(params.status) : null;
  if (status && !STATUSES.has(status)) {
    throw new ValidationError("Estado inválido", "invalid_status");
  }
  return businessRequestRepository.listRequests(query, {
    status,
    q: params.q || "",
  });
}

async function updateRequest(query, userId, requestId, payload = {}) {
  const request = await businessRequestRepository.findById(query, requestId);
  if (!request) throw new NotFoundError("Solicitud no encontrada", "request_not_found");

  const fields = {};
  if (payload.status !== undefined) {
    const status = String(payload.status);
    if (!STATUSES.has(status)) {
      throw new ValidationError("Estado inválido", "invalid_status");
    }
    fields.status = status;
    if (status === "contacted" && !request.contacted_at) fields.contacted_at = new Date();
    if (status === "rejected" && payload.rejection_reason !== undefined) {
      fields.rejection_reason = String(payload.rejection_reason || "").slice(0, 500);
    }
  }
  if (payload.rejection_reason !== undefined && fields.rejection_reason === undefined) {
    fields.rejection_reason = String(payload.rejection_reason || "").slice(0, 500);
  }
  if (payload.business_id !== undefined) {
    const businessId = Number(payload.business_id);
    if (!Number.isInteger(businessId) || businessId <= 0) {
      throw new ValidationError("Negocio inválido", "invalid_business");
    }
    fields.activated_business_id = businessId;
  }
  fields.assigned_to = payload.assigned_to || userId;

  return businessRequestRepository.updateRequest(query, requestId, fields);
}

async function createInvite(query, userId, payload = {}) {
  const type = String(payload.type || "business");
  if (!INVITE_TYPES.has(type)) {
    throw new ValidationError("Tipo de invitación inválido", "invalid_invite_type");
  }
  const maxUses = Math.min(Math.max(Number(payload.max_uses) || 1, 1), 100);
  const days = Math.min(Math.max(Number(payload.expires_in_days) || 30, 1), 365);
  const prefill =
    payload.prefill && typeof payload.prefill === "object" ? payload.prefill : {};

  const invite = await businessRequestRepository.createInvite(query, {
    token: crypto.randomBytes(18).toString("hex"),
    type,
    createdBy: userId,
    maxUses,
    expiresAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
    prefill,
  });

  return {
    ...invite,
    path:
      type === "business"
        ? `/negocios/registro?invite=${invite.token}`
        : `/auth/register?invite=${invite.token}`,
  };
}

async function listInvites(query) {
  return businessRequestRepository.listInvites(query);
}

async function revokeInvite(query, id) {
  const deleted = await businessRequestRepository.deleteInvite(query, id);
  if (!deleted) throw new NotFoundError("Invitación no encontrada", "invite_not_found");
  return { ok: true };
}

async function getInviteStatus(query, token) {
  const invite = await businessRequestRepository.findInviteByToken(query, String(token));
  if (!invite) return { valid: false, reason: "not_found" };
  const expired = invite.expires_at && new Date(invite.expires_at) < new Date();
  if (expired) return { valid: false, reason: "expired" };
  if (invite.uses >= invite.max_uses) return { valid: false, reason: "used_up" };
  return {
    valid: true,
    type: invite.type,
    prefill: invite.prefill || {},
    uses: invite.uses,
    max_uses: invite.max_uses,
    expires_at: invite.expires_at,
    path:
      invite.type === "business"
        ? `/negocios/registro?invite=${invite.token}`
        : `/auth/register?invite=${invite.token}`,
  };
}

export {
  STATUSES,
  createRequest,
  listMine,
  listRequests,
  updateRequest,
  createInvite,
  listInvites,
  revokeInvite,
  getInviteStatus,
};
export default {
  STATUSES,
  createRequest,
  listMine,
  listRequests,
  updateRequest,
  createInvite,
  listInvites,
  revokeInvite,
  getInviteStatus,
};
