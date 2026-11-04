import { ConflictError, NotFoundError, ValidationError } from "../errors/AppError.js";
import { normalizePhone } from "../utils/phone.js";
import businessRepo from "../repositories/businessRepository.js";
import businessClaimRepo from "../repositories/businessClaimRepository.js";
import userRepo from "../repositories/userRepository.js";
import legalService from "./legalService.js";

const RELATIONSHIPS = new Set(["owner", "manager", "representative", "other"]);

const cleanText = (value, max) => {
  const text = String(value ?? "").trim();
  if (!text) return null;
  if (text.length > max) throw new ValidationError(`El texto no puede exceder ${max} caracteres`);
  return text;
};

const cleanEmail = (value) => {
  const email = String(value ?? "").trim().toLowerCase();
  if (!email) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ValidationError("El correo no es válido");
  }
  return email;
};

const validateClaim = (payload) => {
  const claimantName = cleanText(payload.claimant_name, 120);
  if (!claimantName) throw new ValidationError("Tu nombre es requerido");

  const phone = normalizePhone(payload.phone);
  if (!phone || phone.length !== 10) {
    throw new ValidationError("El teléfono debe tener 10 dígitos");
  }

  const relationship = String(payload.relationship || "owner").trim();
  if (!RELATIONSHIPS.has(relationship)) {
    throw new ValidationError("La relación con el negocio no es válida");
  }

  return {
    claimantName,
    phone,
    email: cleanEmail(payload.email),
    relationship,
    message: cleanText(payload.message, 1000),
  };
};

async function submitClaim(db, { business, user = null, payload, meta = {} }) {
  if (!business) throw new NotFoundError("Negocio no encontrado");
  if (business.consent_status === "approved") {
    throw new ConflictError("Este negocio ya autorizó el uso de sus datos", "business_already_approved");
  }

  const pending = await businessClaimRepo.findPendingByBusiness(db, business.id);
  if (pending) {
    throw new ConflictError(
      "Ya hay un reclamo en revisión para este negocio",
      "business_claim_pending"
    );
  }

  legalService.assertAccepted(payload, "business_terms");

  let claimPayload = payload;
  if (user) {
    const account = await userRepo.findByUid(db, user.uid);
    if (account) {
      claimPayload = {
        ...payload,
        claimant_name:
          [account.first_name, account.last_name].filter(Boolean).join(" ") ||
          account.email ||
          account.phone,
        phone: account.phone,
        email: account.email,
      };
    }
  }

  const clean = validateClaim(claimPayload);

  const acceptance = await legalService.record(db, {
    userId: user?.uid || null,
    document: "business_terms",
    context: "business_claim",
    subjectType: "business_claim",
    ip: meta.ip,
    userAgent: meta.userAgent,
  });

  const claim = await businessClaimRepo.create(db, {
    businessId: business.id,
    userId: user?.uid || null,
    claimantName: clean.claimantName,
    phone: clean.phone,
    email: clean.email,
    relationship: clean.relationship,
    message: clean.message,
    acceptanceId: acceptance.id,
  });

  await businessRepo.setConsent(db, business.id, { status: "pending" });
  return claim;
}

async function reviewClaim(db, { claimId, action, reviewerUid, reason = null }) {
  const claim = await businessClaimRepo.findById(db, claimId);
  if (!claim) throw new NotFoundError("Reclamo no encontrado");
  if (claim.status !== "pending") {
    throw new ConflictError("Este reclamo ya fue revisado", "business_claim_reviewed");
  }

  if (action === "reject") {
    const rejected = await businessClaimRepo.reject(db, claimId, reviewerUid, reason);
    const business = await businessRepo.findById(db, claim.business_id);
    if (business && business.consent_status === "pending") {
      await businessRepo.setConsent(db, claim.business_id, { status: "unverified" });
    }
    return rejected;
  }

  if (action !== "approve") {
    throw new ValidationError("Acción inválida");
  }

  const approved = await businessClaimRepo.approve(db, claimId, reviewerUid);
  const business = await businessRepo.setConsent(db, claim.business_id, {
    status: "approved",
    source: "claim",
    approvedBy: reviewerUid,
  });
  if (claim.user_id) {
    await businessRepo.addMember(db, claim.business_id, claim.user_id, "admin");
  }
  return { claim: approved, business };
}

async function listClaims(db, { status = null } = {}) {
  return businessClaimRepo.list(db, { status });
}

async function listBusinessClaims(db, businessId) {
  return businessClaimRepo.listByBusiness(db, businessId);
}

export {
  submitClaim,
  reviewClaim,
  listClaims,
  listBusinessClaims,
};
export default {
  submitClaim,
  reviewClaim,
  listClaims,
  listBusinessClaims,
};
