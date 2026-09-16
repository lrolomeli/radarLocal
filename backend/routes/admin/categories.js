import express from "express";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import { validate } from "../../helpers/validate.js";
import categoryRepo from "../../src/repositories/categoryRepository.js";

const createRules = validate({ name: { required: true, maxLength: 60 } });

export default () => {
  const router = express.Router();

  router.get(
    "/businesses/:id/categories",
    asyncHandler(async (req, res) => {
      res.json(await categoryRepo.findAll(req.db, req.businessId));
    })
  );

  router.post(
    "/businesses/:id/categories",
    createRules,
    asyncHandler(async (req, res) => {
      const name = String(req.body.name).trim();
      const existing = await categoryRepo.findByName(req.db, req.businessId, name);
      if (existing) return res.status(409).json({ error: "Ya existe una categoría con ese nombre" });
      res.status(201).json(await categoryRepo.create(req.db, req.businessId, name));
    })
  );

  router.put(
    "/businesses/:id/categories/:categoryId",
    createRules,
    asyncHandler(async (req, res) => {
      const name = String(req.body.name).trim();
      const existing = await categoryRepo.findByName(req.db, req.businessId, name);
      if (existing && existing.id !== parseInt(req.params.categoryId, 10)) {
        return res.status(409).json({ error: "Ya existe una categoría con ese nombre" });
      }
      const category = await categoryRepo.rename(
        req.db,
        req.params.categoryId,
        req.businessId,
        name
      );
      if (!category) return res.status(404).json({ error: "Categoría no encontrada" });
      res.json(category);
    })
  );

  router.delete(
    "/businesses/:id/categories/:categoryId",
    asyncHandler(async (req, res) => {
      const result = await categoryRepo.remove(req.db, req.params.categoryId, req.businessId);
      if (!result) return res.status(404).json({ error: "Categoría no encontrada" });
      res.json(result);
    })
  );

  return router;
};
