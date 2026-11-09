import express from "express";
import multer from "multer";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import { saveImageFile, MAX_UPLOAD_BYTES, imageFileFilter } from "../../helpers/images.js";
import { normalizeHours, isWithinHours } from "../../src/services/hoursService.js";
import businessRepo from "../../src/repositories/businessRepository.js";
import businessNotifications from "../../src/services/businessNotifications.js";
import { effectiveDirectSales, effectivePickup } from "../../src/services/storeFulfillmentService.js";
import businessSelfFulfillmentService from "../../src/services/businessSelfFulfillmentService.js";
import platformFeeService from "../../src/services/platformFeeService.js";
import {
  SLUG_RE,
  RESERVED_SLUGS,
  cleanCategory,
  cleanDeliveryTime,
  parseDirectSalesFields,
  parseFulfillmentFields,
  validateBusinessPayload,
  validateNewBusiness,
  buildBusinessCreateData,
} from "../../helpers/business.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter: imageFileFilter,
});

export default () => {
  const router = express.Router();

  const withStatus = (b) => ({
    ...b,
    delivery_enabled: b.delivery_enabled === true,
    direct_sales_enabled: effectiveDirectSales(b),
    pickup_enabled: effectivePickup(b),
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

  router.post("/businesses", asyncHandler(async (req, res) => {
    const invalid = validateNewBusiness(req.body);
    if (invalid) return res.status(400).json({ error: invalid });

    const cleanSlug = String(req.body.slug).toLowerCase().trim();
    if (await businessRepo.slugExists(req.db, cleanSlug)) {
      return res.status(409).json({ error: "Este slug ya está en uso" });
    }

    const business = await businessRepo.create(
      req.db,
      buildBusinessCreateData(req.body, {
        active: req.body.active !== false,
        reputation_exempt: req.body.reputation_exempt === true,
        pickup_enabled: req.body.pickup_enabled !== false,
        delivery_enabled: req.body.delivery_enabled === true,
        published_at: req.body.active === false ? null : new Date(),
      })
    );
    res.status(201).json(withStatus(business));
  }));

  router.put("/businesses/home-order", asyncHandler(async (req, res) => {
    const rawIds = req.body?.ids;
    const ids = Array.isArray(rawIds) ? rawIds.map((id) => Number(id)) : null;
    if (
      !ids ||
      !ids.length ||
      ids.some((id) => !Number.isInteger(id) || id <= 0) ||
      new Set(ids).size !== ids.length
    ) {
      return res.status(400).json({
        error: "El orden debe incluir ids válidos sin duplicados",
        code: "invalid_home_order",
      });
    }

    const { rows } = await req.db("SELECT id FROM businesses");
    const existingIds = new Set(rows.map((row) => row.id));
    if (ids.length !== existingIds.size || ids.some((id) => !existingIds.has(id))) {
      return res.status(400).json({
        error: "El orden debe incluir todos los negocios exactamente una vez",
        code: "invalid_home_order",
      });
    }

    const order = await req.tx((q) => businessRepo.reorderHome(q, ids));
    res.json({ home_order: order });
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
    if (req.body.orders_paused !== undefined) {
      fields.orders_paused = req.body.orders_paused === true;
    }
    if (req.body.home_hidden !== undefined) {
      fields.home_hidden = req.body.home_hidden === true;
    }
    if (req.body.catalog_images_enabled !== undefined) {
      fields.catalog_images_enabled = req.body.catalog_images_enabled === true;
    }
    if (req.body.consent_status !== undefined) {
      const status = String(req.body.consent_status);
      if (!["unverified", "pending", "approved"].includes(status)) {
        return res.status(400).json({ error: "Estado de consentimiento inválido" });
      }
      fields.consent_status = status;
      if (status === "approved") {
        fields.consent_source = ["self_registration", "claim", "offline"].includes(req.body.consent_source)
          ? req.body.consent_source
          : "offline";
        fields.consent_approved_at = new Date();
        fields.consent_approved_by = req.user.uid;
      } else {
        fields.consent_source = null;
        fields.consent_approved_at = null;
        fields.consent_approved_by = null;
      }
    }
    if (req.body.category !== undefined) fields.category = cleanCategory(req.body.category);
    if (req.body.hours !== undefined) fields.hours = normalizeHours(req.body.hours);
    if (req.body.delivery_time_estimate !== undefined) {
      fields.delivery_time_estimate = cleanDeliveryTime(req.body.delivery_time_estimate);
    }
    Object.assign(fields, parseDirectSalesFields(req.body).fields);
    Object.assign(fields, parseFulfillmentFields(req.body).fields);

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

  router.put("/businesses/:id/self-fulfillment", asyncHandler(async (req, res) => {
    const action = String(req.body?.action || "");
    const id = req.params.id;
    let business;
    if (action === "approve") {
      business = await businessSelfFulfillmentService.approve(req.db, id, req.user.uid);
    } else if (action === "reject") {
      business = await businessSelfFulfillmentService.reject(req.db, id, req.user.uid);
    } else if (action === "suspend") {
      business = await businessSelfFulfillmentService.suspend(req.db, id, {
        reason: req.body?.reason || "manual",
        actorUid: req.user.uid,
      });
    } else if (action === "restore") {
      business = await businessSelfFulfillmentService.restore(req.db, id, req.user.uid);
    } else {
      return res.status(400).json({ error: "Acción inválida", code: "invalid_action" });
    }
    res.json(withStatus(business));
  }));

  router.get("/businesses/:id/commission", asyncHandler(async (req, res) => {
    const business = await businessRepo.findById(req.db, req.params.id);
    if (!business) return res.status(404).json({ error: "Negocio no encontrado" });
    const ledger = await platformFeeService.getLedger(req.db, {
      fulfillerType: "business",
      fulfillerId: String(business.id),
    });
    res.json({
      business: withStatus(business),
      commission: ledger,
    });
  }));

  router.post("/businesses/:id/commission-payments", asyncHandler(async (req, res) => {
    const business = await businessRepo.findById(req.db, req.params.id);
    if (!business) return res.status(404).json({ error: "Negocio no encontrado" });
    const ledger = await platformFeeService.registerPayment(
      req.db,
      req.tx,
      { fulfillerType: "business", fulfillerId: String(business.id) },
      req.body || {},
      req.user.uid
    );
    res.status(201).json(ledger);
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