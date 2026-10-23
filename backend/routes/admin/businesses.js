import express from "express";
import { authenticate, isSuperAdmin } from "../../middleware/auth.js";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import businessRepo from "../../src/repositories/businessRepository.js";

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
            delivery_max_distance_km: b.delivery_max_distance_km,
            active: b.active,
            role: "super",
          }))
        );
      }
      res.json(await businessRepo.listForUser(req.db, req.user.uid));
    })
  );

  return router;
};
