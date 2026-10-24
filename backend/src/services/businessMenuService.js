import menuImageRepo from "../repositories/menuImageRepository.js";
import { NotFoundError, ValidationError } from "../errors/AppError.js";
import { saveImageFile, removeImageFile } from "../../helpers/images.js";

const MAX_MENU_PAGES = 20;

async function list(db, businessId) {
  return menuImageRepo.listByBusiness(db, businessId);
}

async function addImages(db, business, files) {
  if (!Array.isArray(files) || files.length === 0) {
    throw new ValidationError("No se envió ninguna imagen");
  }

  const existing = await menuImageRepo.listByBusiness(db, business.id);
  if (existing.length + files.length > MAX_MENU_PAGES) {
    throw new ValidationError(`El menú permite hasta ${MAX_MENU_PAGES} páginas`);
  }

  const urls = [];
  try {
    for (const file of files) {
      urls.push(await saveImageFile(file, business.slug, "menu"));
    }
    await menuImageRepo.createMany(db, business.id, urls);
  } catch (err) {
    for (const url of urls) removeImageFile(url);
    throw err;
  }

  return menuImageRepo.listByBusiness(db, business.id);
}

async function removeImage(db, businessId, imageId) {
  const existing = await menuImageRepo.findById(db, imageId, businessId);
  if (!existing) throw new NotFoundError("Página del menú no encontrada");

  await menuImageRepo.remove(db, imageId, businessId);
  removeImageFile(existing.image);
  return menuImageRepo.listByBusiness(db, businessId);
}

async function reorder(db, businessId, imageIds) {
  if (!Array.isArray(imageIds)) {
    throw new ValidationError("image_ids debe ser un arreglo");
  }

  const ids = imageIds.map((id) => Number(id));
  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    throw new ValidationError("El orden del menú no es válido");
  }

  const existing = await menuImageRepo.listByBusiness(db, businessId);
  const existingIds = new Set(existing.map((item) => item.id));
  const uniqueIds = new Set(ids);
  if (
    ids.length !== existing.length ||
    uniqueIds.size !== ids.length ||
    ids.some((id) => !existingIds.has(id))
  ) {
    throw new ValidationError("El orden no coincide con las páginas del menú");
  }

  await menuImageRepo.reorder(db, businessId, ids);
  return menuImageRepo.listByBusiness(db, businessId);
}

export {
  MAX_MENU_PAGES,
  list,
  addImages,
  removeImage,
  reorder,
};
export default {
  MAX_MENU_PAGES,
  list,
  addImages,
  removeImage,
  reorder,
};
