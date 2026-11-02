import express from "express";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import { validate } from "../../helpers/validate.js";
import { publish } from "../../src/services/eventsService.js";
import businessClaimService from "../../src/services/businessClaimService.js";

const reviewRules = validate({
  action: { required: true, oneOf: ["approve", "reject"] },
  reason: { maxLength: 500 },
});

export default () => {
  const router = express.Router();

  router.get("/business-claims", asyncHandler(async (req, res) => {
    const status = req.query.status ? String(req.query.status) : null;
    const rows = await businessClaimService.listClaims(req.db, { status });
    res.json(rows);
  }));

  router.get("/businesses/:id/claims", asyncHandler(async (req, res) => {
    const rows = await businessClaimService.listBusinessClaims(req.db, req.params.id);
    res.json(rows);
  }));

  router.put("/business-claims/:id", reviewRules, asyncHandler(async (req, res) => {
    const result = await req.tx((q) =>
      businessClaimService.reviewClaim(q, {
        claimId: req.params.id,
        action: req.body.action,
        reviewerUid: req.user.uid,
        reason: req.body.reason || null,
      })
    );

    publish("super", "business_claim_reviewed", {
      claim: result.claim,
      business: result.business,
    });

    res.json(result);
  }));

  return router;
};
