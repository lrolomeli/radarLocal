import officeRepo from "../repositories/officeRepository.js";
import { NotFoundError, ValidationError } from "../errors/AppError.js";

const parseCoordinate = (value, { min, max, label, code }) => {
  if (value === "" || value === null || value === undefined) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    throw new ValidationError(`${label} inválida`, code);
  }
  return parsed;
};

const normalize = (body = {}, { partial = false } = {}) => {
  const data = {};

  if (!partial || body.name !== undefined) {
    const name = String(body.name || "").trim();
    if (!name) throw new ValidationError("El nombre es obligatorio", "office_name_required");
    if (name.length > 120) throw new ValidationError("El nombre es demasiado largo", "office_name_too_long");
    data.name = name;
  }

  if (!partial || body.address !== undefined) {
    const address = String(body.address || "").trim();
    if (!address) throw new ValidationError("La dirección es obligatoria", "office_address_required");
    if (address.length > 500) {
      throw new ValidationError("La dirección es demasiado larga", "office_address_too_long");
    }
    data.address = address;
  }

  if (body.phone !== undefined) {
    const phone = String(body.phone || "").trim();
    if (phone.length > 30) throw new ValidationError("El teléfono es demasiado largo", "office_phone_too_long");
    data.phone = phone || null;
  }

  if (body.hours !== undefined) {
    const hours = String(body.hours || "").trim();
    if (hours.length > 200) throw new ValidationError("El horario es demasiado largo", "office_hours_too_long");
    data.hours = hours || null;
  }

  if (body.active !== undefined) data.active = body.active === true;

  const hasLatitude = body.latitude !== undefined;
  const hasLongitude = body.longitude !== undefined;
  if (hasLatitude || hasLongitude) {
    if (hasLatitude !== hasLongitude) {
      throw new ValidationError(
        "Debes enviar latitud y longitud juntas",
        "office_coordinates_incomplete"
      );
    }
    data.latitude = parseCoordinate(body.latitude, {
      min: -90,
      max: 90,
      label: "Latitud de oficina",
      code: "invalid_office_latitude",
    });
    data.longitude = parseCoordinate(body.longitude, {
      min: -180,
      max: 180,
      label: "Longitud de oficina",
      code: "invalid_office_longitude",
    });
  }

  return data;
};

async function list(db) {
  return officeRepo.findAll(db);
}

async function create(db, body) {
  const data = normalize(body);
  return officeRepo.create(db, data);
}

async function update(db, id, body) {
  const existing = await officeRepo.findById(db, id);
  if (!existing) throw new NotFoundError("Oficina no encontrada", "office_not_found");
  const data = normalize(body, { partial: true });
  return officeRepo.update(db, id, data);
}

async function remove(db, id) {
  const removed = await officeRepo.remove(db, id);
  if (!removed) throw new NotFoundError("Oficina no encontrada", "office_not_found");
  return { deleted: true, id: removed.id };
}

export { list, create, update, remove };
export default { list, create, update, remove };
