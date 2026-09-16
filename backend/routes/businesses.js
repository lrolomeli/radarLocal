import express from "express";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import { isWithinHours } from "../src/services/hoursService.js";
import businessRepo from "../src/repositories/businessRepository.js";

export default () => {
  const router = express.Router();

  router.get("/businesses", asyncHandler(async (req, res) => {
    const rows = await businessRepo.findAll(req.db, { activeOnly: true });
    res.json(
      rows.map((b) => ({
        id: b.id,
        slug: b.slug,
        name: b.name,
        description: b.description,
        logo: b.logo,
        banner: b.banner,
        address: b.address,
        timezone: b.timezone,
        delivery_max_distance_km: b.delivery_max_distance_km,
        products_count: b.products_count,
        is_open: isWithinHours(b.hours, b.timezone).open,
      }))
    );
  }));

  router.get("/businesses/:slug", asyncHandler(async (req, res) => {
    const business = await businessRepo.findBySlug(req.db, req.params.slug, { activeOnly: true });
    if (!business) return res.status(404).json({ error: "Negocio no encontrado" });

    const { rows: categories } = await req.db(
      "SELECT id, name FROM categories WHERE business_id = $1 ORDER BY name",
      [business.id]
    );
    const { rows: products } = await req.db(
      `SELECT p.id, p.category_id, p.name, p.description, p.sku, p.price, p.unit_key,
              p.image, p.images, p.available, p.is_featured,
              u.step AS unit_step, u.decimals AS unit_decimals, u.short_label AS unit_short
       FROM products p
       LEFT JOIN unit_definitions u ON u.key = p.unit_key
       WHERE p.business_id = $1
       ORDER BY p.is_featured DESC, p.name`,
      [business.id]
    );
    const { rows: units } = await req.db(
      "SELECT key, name, short_label, step, decimals FROM unit_definitions WHERE active = true ORDER BY sort_order, id"
    );

    res.json({
      business: { ...business, is_open: isWithinHours(business.hours, business.timezone).open },
      categories,
      products,
      units,
    });
  }));

  return router;
};