import express from "express";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import { normalizeHours, isWithinHours } from "../../src/services/hoursService.js";
import businessRepo from "../../src/repositories/businessRepository.js";
import userRepo from "../../src/repositories/userRepository.js";
import businessNotifications from "../../src/services/businessNotifications.js";
import superAlerts from "../../src/services/superAlerts.js";
import { publish } from "../../src/services/eventsService.js";
import businessSelfFulfillmentService from "../../src/services/businessSelfFulfillmentService.js";
import platformFeeService from "../../src/services/platformFeeService.js";
import {
  SLUG_RE,
  RESERVED_SLUGS,
  cleanCategory,
  cleanDeliveryTime,
  parseDirectSalesFields,
  validateBusinessPayload,
} from "../../helpers/business.js";

export default () => {
  const router = express.Router();

  router.post(
    "/businesses/:id/self-fulfillment-request",
    asyncHandler(async (req, res) => {
      const business = await businessSelfFulfillmentService.request(
        req.db,
        req.params.id,
        req.user.uid
      );
      res.status(201).json(business);
    })
  );

  router.get(
    "/businesses/:id/commission",
    asyncHandler(async (req, res) => {
      const ledger = await platformFeeService.getLedger(req.db, {
        fulfillerType: "business",
        fulfillerId: String(req.params.id),
      });
      res.json(ledger);
    })
  );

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
      if (req.body.catalog_images_enabled !== undefined) {
        fields.catalog_images_enabled = req.body.catalog_images_enabled === true;
      }
      if (req.body.address !== undefined) fields.address = req.body.address || {};
      if (req.body.hours !== undefined) fields.hours = normalizeHours(req.body.hours);
      if (req.body.timezone !== undefined) {
        fields.timezone = String(req.body.timezone || "America/Mexico_City");
      }
      if (req.body.delivery_time_estimate !== undefined) {
        fields.delivery_time_estimate = cleanDeliveryTime(req.body.delivery_time_estimate);
      }

      Object.assign(fields, parseDirectSalesFields(req.body).fields);
      if (req.body.pickup_enabled !== undefined) {
        fields.pickup_enabled = req.body.pickup_enabled === true;
      }
      if (
        (fields.direct_sales_enabled === true || fields.pickup_enabled === true) &&
        existing.self_fulfillment_status !== "approved"
      ) {
        return res.status(403).json({
          error: "Necesitas la aprobación de tienda independiente",
          code: "self_fulfillment_not_approved",
        });
      }

      const business = await businessRepo.update(req.db, existing.id, fields);
      res.json({
        ...business,
        publication_pending: business.active === false && business.publication_requested_at !== null,
        is_open: !business.orders_paused && isWithinHours(business.hours, business.timezone).open,
      });
    })
  );

  router.post(
    "/businesses/:id/publication-request",
    asyncHandler(async (req, res) => {
      const existing = await businessRepo.findById(req.db, req.params.id);
      if (!existing) return res.status(404).json({ error: "Negocio no encontrado" });
      if (existing.active) {
        return res.status(409).json({ error: "El negocio ya está publicado", code: "business_published" });
      }
      if (existing.publication_requested_at) {
        return res.status(409).json({
          error: "La solicitud ya está pendiente de revisión",
          code: "business_request_pending",
        });
      }
      const pending = await businessRepo.findPendingByCreator(req.db, req.user.uid);
      if (pending && pending.id !== existing.id) {
        return res.status(409).json({
          error: "Ya tienes otra solicitud de negocio pendiente",
          code: "business_request_pending",
        });
      }

      let business;
      try {
        business = await businessRepo.requestPublication(req.db, existing.id);
      } catch (err) {
        if (err.code === "23505") {
          return res.status(409).json({
            error: "Ya tienes otra solicitud de negocio pendiente",
            code: "business_request_pending",
          });
        }
        throw err;
      }
      if (!business) {
        return res.status(409).json({
          error: "El negocio ya no está disponible para solicitar activación",
          code: "business_not_available",
        });
      }
      const user = await userRepo.findByUid(req.db, req.user.uid);
      try {
        await businessNotifications.notifyBusinessRequest(req.db, business, user);
        await superAlerts.notifyBusinessRequest(req.db, business, user);
      } catch (err) {
        console.error("[business-request] notification error:", err.message);
      }
      publish("super", "business_request", {
        business: { id: business.id, name: business.name, slug: business.slug },
        user: user
          ? { uid: user.uid, first_name: user.first_name, last_name: user.last_name }
          : { uid: req.user.uid },
      });

      res.json({ ...business, publication_pending: true });
    })
  );

  router.delete(
    "/businesses/:id",
    asyncHandler(async (req, res) => {
      const removed = await businessRepo.removeOwnDraft(req.db, req.params.id, req.user.uid);
      if (!removed) {
        return res.status(409).json({
          error: "Solo puedes cancelar una solicitud pendiente propia y sin pedidos",
          code: "business_cannot_cancel",
        });
      }
      res.json({ message: "Solicitud cancelada", business: removed });
    })
  );

  return router;
};
