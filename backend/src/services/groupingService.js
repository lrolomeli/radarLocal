import groupingRepo from "../repositories/groupingRepository.js";
import { NotFoundError, ValidationError } from "../errors/AppError.js";
import { saveImageFile } from "../../helpers/images.js";

async function listGroupings(db, businessId) {
  return groupingRepo.findAllWithProductCount(db, businessId);
}

async function getGrouping(db, businessId, id) {
  const grouping = await groupingRepo.findById(db, id, businessId);
  if (!grouping) throw new NotFoundError("Agrupador no encontrado");
  const products = await groupingRepo.findProductsInGrouping(db, id);
  return { ...grouping, products, product_ids: products.map((p) => p.id) };
}

async function createGrouping(db, business, body, file) {
  const name = String(body.name ?? "").trim();
  if (!name) throw new ValidationError("El nombre del agrupador es requerido");
  const image = file ? await saveImageFile(file, business.slug, "productos") : null;
  return groupingRepo.create(db, business.id, { name, image });
}

async function updateGrouping(db, business, id, body, file) {
  const existing = await groupingRepo.findById(db, id, business.id);
  if (!existing) throw new NotFoundError("Agrupador no encontrado");
  const fields = {};
  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (!name) throw new ValidationError("El nombre del agrupador es requerido");
    fields.name = name;
  }
  if (file) fields.image = await saveImageFile(file, business.slug, "productos");
  return groupingRepo.updateDetails(db, id, business.id, fields);
}

async function deleteGrouping(db, business, id, deleteProducts) {
  const existing = await groupingRepo.findById(db, id, business.id);
  if (!existing) throw new NotFoundError("Agrupador no encontrado");
  if (deleteProducts) {
    await groupingRepo.deleteProducts(db, id);
  } else {
    await groupingRepo.replaceProductsInGrouping(db, business.id, id, []);
  }
  return groupingRepo.remove(db, id, business.id);
}

async function replaceProductsInGrouping(db, businessId, groupingId, productIds) {
  const grouping = await groupingRepo.findById(db, groupingId, businessId);
  if (!grouping) throw new NotFoundError("Agrupador no encontrado");
  const ids = (Array.isArray(productIds) ? productIds : [])
    .map((id) => parseInt(id, 10))
    .filter(Boolean);
  await groupingRepo.replaceProductsInGrouping(db, businessId, groupingId, ids);
}

export {
  listGroupings,
  getGrouping,
  createGrouping,
  updateGrouping,
  deleteGrouping,
  replaceProductsInGrouping,
};
export default {
  listGroupings,
  getGrouping,
  createGrouping,
  updateGrouping,
  deleteGrouping,
  replaceProductsInGrouping,
};
