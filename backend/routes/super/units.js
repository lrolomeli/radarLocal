import express from "express";
import { authenticate, requireSuperAdmin } from "../../middleware/auth.js";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import unitRepo from "../../src/repositories/unitRepository.js";

export default () => {
  const router = express.Router();

  router.use(authenticate, requireSuperAdmin);

  router.get("/units", asyncHandler(async (_req, res) => {
    const rows = await unitRepo.findAll(_req.db);
    res.json(rows);
  }));

  router.post("/units", asyncHandler(async (req, res) => {
    const { key, name, short_label, step, decimals, active } = req.body;
    if (key !== undefined && key !== null && !String(key).match(/^[a-z][a-z0-9_]{1,19}$/)) {
      return res.status(400).json({ error: "La clave de la unidad solo puede tener minúsculas, números y _" });
    }
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: "El nombre es requerido" });
    }
    const parsedStep = parseFloat(step ?? 1);
    if (Number.isNaN(parsedStep) || parsedStep <= 0) {
      return res.status(400).json({ error: "El step debe ser mayor a 0" });
    }
    try {
      const unit = await unitRepo.create(req.db, {
        key,
        name: String(name).trim(),
        short_label: short_label ? String(short_label).trim() : undefined,
        step: parsedStep,
        decimals: parseInt(decimals ?? 0, 10) || 0,
        active,
      });
      res.status(201).json(unit);
    } catch (err) {
      if (err.code === "23505") return res.status(409).json({ error: "Ya existe una unidad con esa clave" });
      throw err;
    }
  }));

  router.put("/units/:id", asyncHandler(async (req, res) => {
    const { name, short_label, step, decimals, active } = req.body;
    const fields = {};
    if (name !== undefined) fields.name = name;
    if (short_label !== undefined) fields.short_label = short_label;
    if (step !== undefined) {
      const parsedStep = parseFloat(step);
      if (Number.isNaN(parsedStep) || parsedStep <= 0) {
        return res.status(400).json({ error: "El step debe ser mayor a 0" });
      }
      fields.step = parsedStep;
    }
    if (decimals !== undefined) fields.decimals = parseInt(decimals, 10) || 0;
    if (active !== undefined) fields.active = active;
    if (!Object.keys(fields).length) return res.status(400).json({ error: "Nada que actualizar" });

    const unit = await unitRepo.update(req.db, req.params.id, fields);
    if (!unit) return res.status(404).json({ error: "Unidad no encontrada" });
    res.json(unit);
  }));

  router.delete("/units/:id", asyncHandler(async (req, res) => {
    const result = await unitRepo.remove(req.db, req.params.id);
    if (!result) return res.status(404).json({ error: "Unidad no encontrada" });
    if (result.error === "preset") {
      return res.status(400).json({ error: "No se puede eliminar una unidad predefinida" });
    }
    res.json({ deleted: true });
  }));

  router.post("/units/reset", asyncHandler(async (req, res) => {
    const rows = await unitRepo.resetPresets(req.db);
    res.json(rows);
  }));

  return router;
};