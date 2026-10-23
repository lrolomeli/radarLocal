import express from "express";
import { authenticate, requireNotSuspended } from "../middleware/auth.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import { normalizeHours } from "../src/services/hoursService.js";
import storefrontService from "../src/services/storefrontService.js";
import settingsRepo from "../src/repositories/settingsRepository.js";
import businessRepo from "../src/repositories/businessRepository.js";
import userRepo from "../src/repositories/userRepository.js";
import businessNotifications from "../src/services/businessNotifications.js";
import superAlerts from "../src/services/superAlerts.js";
import { publish } from "../src/services/eventsService.js";
import {
  SLUG_RE,
  RESERVED_SLUGS,
  cleanCategory,
  cleanDeliveryTime,
  validateBusinessPayload,
} from "../helpers/business.js";

const validLocation = (address) => {
  if (!address || typeof address !== "object") return false;
  if (!String(address.street || "").trim()) return false;
  if (!String(address.ext_num || "").trim()) return false;
  if (address.latitude === null || address.latitude === undefined || address.latitude === "") return false;
  if (address.longitude === null || address.longitude === undefined || address.longitude === "") return false;
  const lat = Number(address.latitude);
  const lng = Number(address.longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
};

const validateSelfService = (body) => {
  if (!String(body.name || "").trim()) return "El nombre es requerido";
  if (String(body.name).trim().length > 150) return "El nombre es muy largo";
  const slug = String(body.slug || "").toLowerCase().trim();
  if (!SLUG_RE.test(slug)) return "El slug solo puede tener minúsculas, números y guiones";
  if (RESERVED_SLUGS.has(slug)) return "Este slug no está disponible";
  if (!cleanCategory(body.category)) return "Selecciona una categoría";
  if (String(body.description || "").length > 1000) {
    return "La descripción no puede exceder 1000 caracteres";
  }
  if (!validLocation(body.address)) {
    return "Completa la ubicación del negocio con calle, número y pin en el mapa";
  }
  return validateBusinessPayload(body);
};

export default () => {
  const router = express.Router();

  router.post("/businesses", authenticate, requireNotSuspended, asyncHandler(async (req, res) => {
    const invalid = validateSelfService(req.body);
    if (invalid) return res.status(400).json({ error: invalid });

    const cleanSlug = String(req.body.slug).toLowerCase().trim();
    if (await businessRepo.slugExists(req.db, cleanSlug)) {
      return res.status(409).json({ error: "Este slug ya está en uso" });
    }
    if (await businessRepo.findPendingByCreator(req.db, req.user.uid)) {
      return res.status(409).json({
        error: "Ya tienes una solicitud de negocio pendiente",
        code: "business_request_pending",
      });
    }

    let business;
    try {
      business = await req.tx(async (q) => {
        const created = await businessRepo.create(q, {
          slug: cleanSlug,
          name: String(req.body.name).trim(),
          description: req.body.description || "",
          category: cleanCategory(req.body.category),
          address: req.body.address,
          hours: normalizeHours(req.body.hours),
          timezone: req.body.timezone || "America/Mexico_City",
          delivery_max_distance_km: parseFloat(req.body.delivery_max_distance_km ?? 0.5),
          delivery_time_estimate: cleanDeliveryTime(req.body.delivery_time_estimate),
          active: false,
          orders_paused: false,
          reputation_exempt: false,
          created_by: req.user.uid,
          publication_requested_at: new Date(),
          published_at: null,
        });
        await businessRepo.addMember(q, created.id, req.user.uid, "admin");
        return created;
      });
    } catch (err) {
      if (err.code === "23505" && err.constraint === "businesses_one_pending_request_per_user") {
        return res.status(409).json({
          error: "Ya tienes una solicitud de negocio pendiente",
          code: "business_request_pending",
        });
      }
      if (err.code === "23505") {
        return res.status(409).json({ error: "Este slug ya está en uso" });
      }
      throw err;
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

    res.status(201).json({ ...business, publication_pending: true });
  }));

  router.get("/config", asyncHandler(async (req, res) => {
    const commissionRate = await settingsRepo.getCommissionRate(req.db);
    const orderMaxItems = await settingsRepo.getOrderMaxItems(req.db);
    res.json({
      order_max_items: orderMaxItems,
      commission_rate: commissionRate,
    });
  }));

  router.get("/businesses", asyncHandler(async (req, res) => {
    const rows = await storefrontService.listDirectory(req.db, {
      lat: req.query.lat,
      lng: req.query.lng,
      search: req.query.search,
      inRange: req.query.in_range === "1" || req.query.in_range === "true",
    });
    res.json(rows);
  }));

  router.get("/businesses/featured", asyncHandler(async (req, res) => {
    const rows = await storefrontService.listFeatured(req.db, { limit: req.query.limit });
    res.json(rows);
  }));

  router.get("/businesses/product-stacks", asyncHandler(async (req, res) => {
    const stacks = await storefrontService.listProductStacks(req.db, {
      businesses: req.query.businesses,
      perBusiness: req.query.per_business,
      lat: req.query.lat,
      lng: req.query.lng,
      inRange: req.query.in_range === "1" || req.query.in_range === "true",
    });
    res.json(stacks);
  }));

  router.get("/businesses/products", asyncHandler(async (req, res) => {
    const rows = await storefrontService.searchProducts(req.db, {
      search: req.query.search,
      lat: req.query.lat,
      lng: req.query.lng,
      inRange: req.query.in_range === "1" || req.query.in_range === "true",
      limit: req.query.limit,
    });
    res.json(rows);
  }));

  router.get("/map/businesses", asyncHandler(async (req, res) => {
    const pins = await storefrontService.listMapPins(req.db, {
      lat: req.query.lat,
      lng: req.query.lng,
      inRange: req.query.in_range === "1" || req.query.in_range === "true",
    });
    res.json(pins);
  }));

  router.get("/businesses/:slug", asyncHandler(async (req, res) => {
    const storefront = await storefrontService.getStorefront(req.db, req.params.slug, {
      lat: req.query.lat,
      lng: req.query.lng,
    });
    if (!storefront) return res.status(404).json({ error: "Negocio no encontrado" });
    res.json(storefront);
  }));

  return router;
};
