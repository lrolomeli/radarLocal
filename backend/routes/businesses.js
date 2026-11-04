import express from "express";
import { authenticate, authenticateOptional, requireNotSuspended } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimiter.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import { validate } from "../helpers/validate.js";
import storefrontService from "../src/services/storefrontService.js";
import settingsRepo from "../src/repositories/settingsRepository.js";
import businessRepo from "../src/repositories/businessRepository.js";
import userRepo from "../src/repositories/userRepository.js";
import businessNotifications from "../src/services/businessNotifications.js";
import businessClaimService from "../src/services/businessClaimService.js";
import legalService from "../src/services/legalService.js";
import superAlerts from "../src/services/superAlerts.js";
import { publish } from "../src/services/eventsService.js";
import {
  validateNewBusiness,
  buildBusinessCreateData,
} from "../helpers/business.js";

const claimRules = validate({
  claimant_name: { required: true, maxLength: 120 },
  phone: { required: true, pattern: /^\d{10}$/ },
  email: { type: "email", maxLength: 200 },
  relationship: { oneOf: ["owner", "manager", "representative", "other"] },
  message: { maxLength: 1000 },
  terms_accepted: { required: true, type: "boolean" },
  terms_version: { required: true, maxLength: 20 },
});

export default () => {
  const router = express.Router();

  router.post("/businesses", authenticate, requireNotSuspended, asyncHandler(async (req, res) => {
    const invalid = validateNewBusiness(req.body);
    if (invalid) return res.status(400).json({ error: invalid });

    legalService.assertAccepted(req.body, "business_terms");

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
        const created = await businessRepo.create(
          q,
          buildBusinessCreateData(req.body, {
            active: false,
            orders_paused: false,
            reputation_exempt: false,
            created_by: req.user.uid,
            publication_requested_at: new Date(),
            published_at: null,
            consent_status: "approved",
            consent_source: "self_registration",
            consent_approved_at: new Date(),
            consent_approved_by: req.user.uid,
          })
        );
        await businessRepo.addMember(q, created.id, req.user.uid, "admin");
        await legalService.record(q, {
          userId: req.user.uid,
          document: "business_terms",
          context: "business_create",
          subjectType: "business",
          subjectId: String(created.id),
          ...legalService.requestMeta(req),
        });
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

  router.post(
    "/businesses/:slug/claim",
    authenticateOptional,
    requireNotSuspended,
    authLimiter,
    claimRules,
    asyncHandler(async (req, res) => {
      const business = await businessRepo.findBySlug(req.db, req.params.slug, { activeOnly: true });
      if (!business) return res.status(404).json({ error: "Negocio no encontrado" });
      if (business.consent_status === "approved") {
        return res.status(409).json({
          error: "Este negocio ya autorizó el uso de sus datos",
          code: "business_already_approved",
        });
      }

      let claim;
      try {
        claim = await req.tx((q) =>
          businessClaimService.submitClaim(q, {
            business,
            user: req.user || null,
            payload: req.body,
            meta: legalService.requestMeta(req),
          })
        );
      } catch (err) {
        if (
          err.code === "23505" &&
          err.constraint === "business_claims_one_pending_per_business"
        ) {
          return res.status(409).json({
            error: "Ya hay un reclamo en revisión para este negocio",
            code: "business_claim_pending",
          });
        }
        throw err;
      }

      try {
        await superAlerts.notifyBusinessClaim(req.db, business, claim);
      } catch (err) {
        console.error("[business-claim] notification error:", err.message);
      }
      publish("super", "business_claim", {
        claim: {
          id: claim.id,
          business_id: claim.business_id,
          claimant_name: claim.claimant_name,
          phone: claim.phone,
        },
        business: { id: business.id, name: business.name, slug: business.slug },
      });

      res.status(201).json({ ...claim, consent_status: "pending" });
    })
  );

  router.get("/config", asyncHandler(async (req, res) => {
    const commissionRate = await settingsRepo.getCommissionRate(req.db);
    const commissionMode = await settingsRepo.getCommissionMode(req.db);
    const orderMaxItems = await settingsRepo.getOrderMaxItems(req.db);
    res.json({
      order_max_items: orderMaxItems,
      commission_rate: commissionRate,
      commission_mode: commissionMode,
    });
  }));

  router.get("/config/late-night-modal", asyncHandler(async (req, res) => {
    const config = await settingsRepo.getLateNightModalConfig(req.db);
    let business = null;
    if (config.businessSlug) {
      const row = await businessRepo.findBySlug(req.db, config.businessSlug, {
        activeOnly: true,
      });
      if (row) {
        business = {
          id: row.id,
          name: row.name,
          slug: row.slug,
          banner: row.banner,
          logo: row.logo,
        };
      }
    }
    const enabled = config.enabled && Boolean(business);
    res.json({
      enabled,
      title: config.title,
      body: config.body,
      cta: config.cta,
      business: enabled ? business : null,
    });
  }));

  router.get("/businesses", asyncHandler(async (req, res) => {
    const rows = await storefrontService.listDirectory(req.db, {
      lat: req.query.lat,
      lng: req.query.lng,
      search: req.query.search,
      home: req.query.home === "1" || req.query.home === "true",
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
    });
    res.json(stacks);
  }));

  router.get("/businesses/products", asyncHandler(async (req, res) => {
    const rows = await storefrontService.searchProducts(req.db, {
      search: req.query.search,
      lat: req.query.lat,
      lng: req.query.lng,
      limit: req.query.limit,
    });
    res.json(rows);
  }));

  router.get("/map/businesses", asyncHandler(async (req, res) => {
    const pins = await storefrontService.listMapPins(req.db, {
      lat: req.query.lat,
      lng: req.query.lng,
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
