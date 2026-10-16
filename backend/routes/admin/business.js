import express from "express";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import { normalizeHours, isWithinHours } from "../../src/services/hoursService.js";
import businessRepo from "../../src/repositories/businessRepository.js";
import {
  SLUG_RE,
  RESERVED_SLUGS,
  cleanCategory,
  cleanDeliveryTime,
  validateBusinessPayload,
} from "../../helpers/business.js";

export default () => {
  const router = express.Router();

  router.put(
    "/businesses/:id",
    asyncHandler(async (req, res) => {
      const existing = await businessRepo.findById(req.db, req.params.id);
      if (!existing) return res.status(404).json({ error: "Negocio no encontrado" });

      const invalid = validateBusinessPayload(req.body);
      if (invalid) return res.status(400).json({ error: invalid });

      const fields = {};

      if (req.body.name !== undefined) {
        const name = String(req.body.name).trim();
        if (!name) return res.status(400).json({ error: "El nombre es requerido" });
        if (name.length > 150) return res.status(400).json({ error: "El nombre es muy largo" });
        fields.name = name;
      }

      if (req.body.slug !== undefined) {
        const cleanSlug = String(req.body.slug).toLowerCase().trim();
        if (!SLUG_RE.test(cleanSlug)) {
          return res.status(400).json({ error: "El slug solo puede tener minúsculas, números y guiones" });
        }
        if (RESERVED_SLUGS.has(cleanSlug)) {
          return res.status(400).json({ error: "Este slug no está disponible" });
        }
        if (await businessRepo.slugExists(req.db, cleanSlug, existing.id)) {
          return res.status(409).json({ error: "Este slug ya está en uso" });
        }
        fields.slug = cleanSlug;
      }

      if (req.body.description !== undefined) {
        if (String(req.body.description).length > 1000) {
          return res.status(400).json({ error: "La descripción no puede exceder 1000 caracteres" });
        }
        fields.description = String(req.body.description || "");
      }

      if (req.body.category !== undefined) fields.category = cleanCategory(req.body.category);
      if (req.body.orders_paused !== undefined) {
        fields.orders_paused = req.body.orders_paused === true;
      }
      if (req.body.address !== undefined) fields.address = req.body.address || {};
      if (req.body.hours !== undefined) fields.hours = normalizeHours(req.body.hours);
      if (req.body.timezone !== undefined) {
        fields.timezone = String(req.body.timezone || "America/Mexico_City");
      }
      if (req.body.delivery_max_distance_km !== undefined) {
        fields.delivery_max_distance_km = parseFloat(req.body.delivery_max_distance_km);
      }
      if (req.body.delivery_time_estimate !== undefined) {
        fields.delivery_time_estimate = cleanDeliveryTime(req.body.delivery_time_estimate);
      }

      const business = await businessRepo.update(req.db, existing.id, fields);
      res.json({
        ...business,
        is_open: !business.orders_paused && isWithinHours(business.hours, business.timezone).open,
      });
    })
  );

  return router;
};
