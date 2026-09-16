import express from "express";
import { authenticate, requireSuperAdmin } from "../../middleware/auth.js";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import catalogRepo from "../../src/repositories/catalogRepository.js";
import unitRepo from "../../src/repositories/unitRepository.js";

export default () => {
  const router = express.Router();

  router.use(authenticate, requireSuperAdmin);

  router.get("/catalog", asyncHandler(async (req, res) => {
    const rows = await catalogRepo.findAll(req.db, {
      search: req.query.search || undefined,
      category: req.query.category || undefined,
    });
    res.json(rows);
  }));

  router.get("/catalog/categories", asyncHandler(async (req, res) => {
    const categories = await catalogRepo.listCategories(req.db);
    res.json(categories);
  }));

  router.post("/catalog", asyncHandler(async (req, res) => {
    const { name, description, category_name, unit_key, image, suggested_price, active } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: "El nombre es requerido" });
    }
    if (unit_key) {
      const unit = await unitRepo.findByKey(req.db, unit_key);
      if (!unit) return res.status(400).json({ error: "Unidad de venta inválida" });
    }
    let price = null;
    if (suggested_price !== undefined && suggested_price !== null && suggested_price !== "") {
      price = parseFloat(suggested_price);
      if (Number.isNaN(price) || price < 0) {
        return res.status(400).json({ error: "El precio sugerido es inválido" });
      }
    }
    const item = await catalogRepo.create(req.db, {
      name: String(name).trim(),
      description: description || "",
      category_name: category_name || null,
      unit_key: unit_key || "pieces",
      image: image || null,
      suggested_price: price,
      active: active !== false,
    });
    res.status(201).json(item);
  }));

  router.put("/catalog/:id", asyncHandler(async (req, res) => {
    if (req.body.unit_key) {
      const unit = await unitRepo.findByKey(req.db, req.body.unit_key);
      if (!unit) return res.status(400).json({ error: "Unidad de venta inválida" });
    }
    const fields = {};
    for (const key of ["name", "description", "category_name", "unit_key", "image", "active"]) {
      if (req.body[key] !== undefined) fields[key] = req.body[key];
    }
    if (req.body.suggested_price !== undefined) {
      const price = req.body.suggested_price;
      fields.suggested_price =
        price === null || price === "" ? null : parseFloat(price);
      if (fields.suggested_price !== null && (Number.isNaN(fields.suggested_price) || fields.suggested_price < 0)) {
        return res.status(400).json({ error: "El precio sugerido es inválido" });
      }
    }
    const item = await catalogRepo.update(req.db, req.params.id, fields);
    if (!item) return res.status(404).json({ error: "Plantilla no encontrada" });
    res.json(item);
  }));

  router.delete("/catalog/:id", asyncHandler(async (req, res) => {
    const removed = await catalogRepo.remove(req.db, req.params.id);
    if (!removed) return res.status(404).json({ error: "Plantilla no encontrada" });
    res.json({ deleted: true });
  }));

  return router;
};