import express from "express";
import multer from "multer";
import { authenticate, requireSuperAdmin } from "../../middleware/auth.js";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import { validate } from "../../helpers/validate.js";
import { saveImageFile } from "../../helpers/images.js";
import { normalizeHours, isWithinHours } from "../../src/services/hoursService.js";
import businessRepo from "../../src/repositories/businessRepository.js";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,49}$/;
const RESERVED_SLUGS = new Set([
  "auth", "api", "admin", "super", "cuenta", "driver", "repartidor",
  "mapa", "images", "health", "cp", "geocode", "events", "static", "www",
  "featured", "product-stacks", "negocios",
]);

const createRules = validate({
  slug: { required: true, maxLength: 50 },
  name: { required: true, maxLength: 150 },
  description: { maxLength: 1000 },
  timezone: { maxLength: 60 },
});

const validateBusinessPayload = async (body) => {
  const radius = parseFloat(String(body.delivery_max_distance_km ?? "0.5"));
  if (Number.isNaN(radius) || radius < 0 || radius > 999) {
    return "El rango de entrega debe ser un número entre 0 y 999 km";
  }
  if (body.hours !== undefined) {
    if (typeof body.hours !== "object" || body.hours === null) {
      return "Horario inválido";
    }
  }
  if (body.address !== undefined && (typeof body.address !== "object" || body.address === null)) {
    return "Dirección inválida";
  }
  if (body.category !== undefined && body.category !== null && typeof body.category !== "string") {
    return "Categoría inválida";
  }
  return null;
};

const cleanCategory = (value) => {
  const category = String(value ?? "").trim();
  return category ? category.slice(0, 40) : null;
};

export default () => {
  const router = express.Router();

  router.use(authenticate, requireSuperAdmin);

  router.get("/businesses", asyncHandler(async (req, res) => {
    const rows = await businessRepo.findAll(req.db);
    res.json(rows.map((b) => ({ ...b, is_open: isWithinHours(b.hours, b.timezone).open })));
  }));

  router.get("/businesses/:id", asyncHandler(async (req, res) => {
    const business = await businessRepo.findById(req.db, req.params.id);
    if (!business) return res.status(404).json({ error: "Negocio no encontrado" });
    const members = await businessRepo.listMembers(req.db, business.id);
    res.json({ ...business, members, is_open: isWithinHours(business.hours, business.timezone).open });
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
    const invalid = await validateBusinessPayload(req.body);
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
      active: req.body.active !== false,
    });
    res.status(201).json({ ...business, is_open: isWithinHours(business.hours, business.timezone).open });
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
    const invalid = await validateBusinessPayload(req.body);
    if (invalid) return res.status(400).json({ error: invalid });

    for (const key of ["name", "description", "logo", "banner", "address", "timezone", "active"]) {
      if (req.body[key] !== undefined) fields[key] = req.body[key];
    }
    if (req.body.category !== undefined) fields.category = cleanCategory(req.body.category);
    if (req.body.hours !== undefined) fields.hours = normalizeHours(req.body.hours);
    if (req.body.delivery_max_distance_km !== undefined) {
      fields.delivery_max_distance_km = parseFloat(req.body.delivery_max_distance_km);
    }

    const business = await businessRepo.update(req.db, existing.id, fields);
    res.json({ ...business, is_open: isWithinHours(business.hours, business.timezone).open });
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