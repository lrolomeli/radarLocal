import express from "express";
import multer from "multer";
import { authenticate, requireSuperAdmin } from "../../middleware/auth.js";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import { validate } from "../../helpers/validate.js";
import { saveImageFile, MAX_UPLOAD_BYTES, imageFileFilter } from "../../helpers/images.js";
import { normalizeHours, isWithinHours } from "../../src/services/hoursService.js";
import businessRepo from "../../src/repositories/businessRepository.js";
import businessNotifications from "../../src/services/businessNotifications.js";
import {
  SLUG_RE,
  RESERVED_SLUGS,
  cleanCategory,
  cleanDeliveryTime,
  validateBusinessPayload,
} from "../../helpers/business.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter: imageFileFilter,
});

const createRules = validate({
  slug: { required: true, maxLength: 50 },
  name: { required: true, maxLength: 150 },
  description: { maxLength: 1000 },
  timezone: { maxLength: 60 },
});

export default () => {
  const router = express.Router();

  router.use(authenticate, requireSuperAdmin);

  const withStatus = (b) => ({
    ...b,
    publication_pending: Boolean(b.publication_pending ?? (b.active === false && b.publication_requested_at)),
    is_open: !b.orders_paused && isWithinHours(b.hours, b.timezone).open,
  });

  router.get("/businesses", asyncHandler(async (req, res) => {
    const rows = await businessRepo.findAll(req.db);
    res.json(rows.map(withStatus));
  }));

  router.get("/businesses/:id", asyncHandler(async (req, res) => {
    const business = await businessRepo.findById(req.db, req.params.id);
    if (!business) return res.status(404).json({ error: "Negocio no encontrado" });
    const members = await businessRepo.listMembers(req.db, business.id);
    res.json({ ...withStatus(business), members });
  }));

  router.post("/businesses", createRules, asyncHandler(async (req, res) => {
    const { slug, name } = req.body;
    const cleanSlug = String(slug).toLowerCase().trim();
    if (!SLUG_RE.test(cleanSlug)) {
      return res.status(400).json({ error: "El slug solo puede tener minúsculas, números y guiones" });
    }
    if (RESERVED_SLUGS.has(cleanSlug)) {
      return res.status(400).json({ error: "Este slug no está disponible" });
    }
    if (await businessRepo.slugExists(req.db, cleanSlug)) {
      return res.status(409).json({ error: "Este slug ya está en uso" });
    }
    const invalid = validateBusinessPayload(req.body);
    if (invalid) return res.status(400).json({ error: invalid });

    const business = await businessRepo.create(req.db, {
      slug: cleanSlug,
      name,
      description: req.body.description || "",
      category: cleanCategory(req.body.category),
      address: req.body.address || {},
      hours: normalizeHours(req.body.hours),
      timezone: req.body.timezone || "America/Mexico_City",
      delivery_max_distance_km: parseFloat(req.body.delivery_max_distance_km ?? 0.5),
      delivery_time_estimate: cleanDeliveryTime(req.body.delivery_time_estimate),
      active: req.body.active !== false,
      reputation_exempt: req.body.reputation_exempt === true,
      published_at: req.body.active === false ? null : new Date(),
    });
    res.status(201).json(withStatus(business));
  }));

  router.put("/businesses/:id", asyncHandler(async (req, res) => {
    const existing = await businessRepo.findById(req.db, req.params.id);
    if (!existing) return res.status(404).json({ error: "Negocio no encontrado" });

    const fields = {};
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
    const invalid = validateBusinessPayload(req.body);
    if (invalid) return res.status(400).json({ error: invalid });

    for (const key of ["name", "description", "logo", "banner", "address", "timezone"]) {
      if (req.body[key] !== undefined) fields[key] = req.body[key];
    }
    if (req.body.active !== undefined) {
      fields.active = req.body.active === true;
      fields.publication_requested_at = null;
      fields.published_at = req.body.active === true ? new Date() : existing.published_at;
    }
    if (req.body.reputation_exempt !== undefined) {
      fields.reputation_exempt = req.body.reputation_exempt === true;
    }
    if (req.body.category !== undefined) fields.category = cleanCategory(req.body.category);
    if (req.body.hours !== undefined) fields.hours = normalizeHours(req.body.hours);
    if (req.body.delivery_max_distance_km !== undefined) {
      fields.delivery_max_distance_km = parseFloat(req.body.delivery_max_distance_km);
    }
    if (req.body.delivery_time_estimate !== undefined) {
      fields.delivery_time_estimate = cleanDeliveryTime(req.body.delivery_time_estimate);
    }

    const business = await businessRepo.update(req.db, existing.id, fields);
    if (!existing.active && business.active) {
      try {
        await businessNotifications.notifyBusinessPublished(req.db, business);
      } catch (err) {
        console.error("[business-published] notification error:", err.message);
      }
    }
    res.json(withStatus(business));
  }));

  router.delete("/businesses/:id", asyncHandler(async (req, res) => {
    try {
      const removed = await businessRepo.remove(req.db, req.params.id);
      if (!removed) return res.status(404).json({ error: "Negocio no encontrado" });
      res.json({ message: "Negocio eliminado" });
    } catch (err) {
      if (err.code === "23503") {
        return res.status(409).json({
          error: "No se puede eliminar: el negocio tiene pedidos asociados. Desactívalo en su lugar.",
        });
      }
      throw err;
    }
  }));

  router.post("/businesses/:id/logo", upload.single("image"), asyncHandler(async (req, res) => {
    const business = await businessRepo.findById(req.db, req.params.id);
    if (!business) return res.status(404).json({ error: "Negocio no encontrado" });
    if (!req.file) return res.status(400).json({ error: "No se envió ninguna imagen" });
    const url = await saveImageFile(req.file, business.slug, "logo");
    const updated = await businessRepo.update(req.db, business.id, { logo: url });
    res.json({ url, business: updated });
  }));

  router.post("/businesses/:id/banner", upload.single("image"), asyncHandler(async (req, res) => {
    const business = await businessRepo.findById(req.db, req.params.id);
    if (!business) return res.status(404).json({ error: "Negocio no encontrado" });
    if (!req.file) return res.status(400).json({ error: "No se envió ninguna imagen" });
    const url = await saveImageFile(req.file, business.slug, "banner");
    const updated = await businessRepo.update(req.db, business.id, { banner: url });
    res.json({ url, business: updated });
  }));

  return router;
};