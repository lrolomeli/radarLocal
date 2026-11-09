import express from "express";
import { authenticate, isSuperAdmin } from "../../middleware/auth.js";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import businessRepo from "../../src/repositories/businessRepository.js";
import { effectiveDirectSales, effectivePickup } from "../../src/services/storeFulfillmentService.js";

export default () => {
  const router = express.Router();

  router.get(
    "/businesses",
    authenticate,
    asyncHandler(async (req, res) => {
      const mine = req.query.mine === "1" || req.query.mine === "true";
      if (!mine && (await isSuperAdmin(req.db, req.user.uid))) {
        const rows = await businessRepo.findAll(req.db);
        return res.json(
          rows.map((b) => ({
            id: b.id,
            slug: b.slug,
            name: b.name,
            description: b.description,
            category: b.category,
            logo: b.logo,
            banner: b.banner,
            address: b.address,
            hours: b.hours,
            timezone: b.timezone,
            delivery_time_estimate: b.delivery_time_estimate,
            delivery_enabled: b.delivery_enabled === true,
            direct_sales_enabled: effectiveDirectSales(b),
            pickup_enabled: effectivePickup(b),
            self_fulfillment_status: b.self_fulfillment_status,
            self_fulfillment_requested_at: b.self_fulfillment_requested_at,
            self_fulfillment_approved_at: b.self_fulfillment_approved_at,
            fulfillment_suspended_reason: b.fulfillment_suspended_reason,
            fulfillment_suspended_at: b.fulfillment_suspended_at,
            direct_delivery_mode: b.direct_delivery_mode,
            direct_delivery_fixed_fee: b.direct_delivery_fixed_fee,
            direct_delivery_block_meters: b.direct_delivery_block_meters,
            direct_delivery_block_price: b.direct_delivery_block_price,
            direct_delivery_max_distance_km: b.direct_delivery_max_distance_km,
            direct_delivery_time_estimate: b.direct_delivery_time_estimate,
            active: b.active,
            catalog_images_enabled: b.catalog_images_enabled !== false,
            role: "super",
          }))
        );
      }
      res.json(await businessRepo.listForUser(req.db, req.user.uid));
    })
  );

  return router;
};
