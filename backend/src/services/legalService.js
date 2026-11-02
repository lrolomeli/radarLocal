import { ValidationError } from "../errors/AppError.js";
import { LEGAL_VERSIONS } from "../legal/versions.js";
import legalAcceptanceRepo from "../repositories/legalAcceptanceRepository.js";

const currentVersion = (document) => LEGAL_VERSIONS[document] || null;

const assertVersion = (document, version) => {
  const expected = currentVersion(document);
  if (!expected) throw new ValidationError("Documento legal desconocido");
  if (!version) throw new ValidationError("La versión de los términos es requerida");
  if (String(version) !== expected) {
    throw new ValidationError(
      "Los términos cambiaron. Recarga la página e inténtalo de nuevo.",
      "terms_version_mismatch"
    );
  }
};

const assertAccepted = (
  payload,
  document = "client_terms",
  { field = "terms_accepted", versionField = "terms_version" } = {}
) => {
  if (payload[field] !== true) {
    throw new ValidationError("Debes aceptar los Términos de Servicio");
  }
  assertVersion(document, payload[versionField]);
};

const requestMeta = (req) => ({
  ip:
    req.ip ||
    String(req.headers["x-forwarded-for"] || "")
      .split(",")[0]
      .trim() ||
    null,
  userAgent: req.headers["user-agent"] || null,
});

const record = async (
  db,
  { userId = null, document, context, subjectType = null, subjectId = null, ip, userAgent, version }
) =>
  legalAcceptanceRepo.create(db, {
    userId,
    document,
    version: version || currentVersion(document),
    context,
    subjectType,
    subjectId,
    ip,
    userAgent,
  });

export { currentVersion, assertVersion, assertAccepted, requestMeta, record };
export default { currentVersion, assertVersion, assertAccepted, requestMeta, record };
