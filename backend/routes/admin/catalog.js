import express from "express";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import catalogRepo from "../../src/repositories/catalogRepository.js";
import productRepo from "../../src/repositories/productRepository.js";

export default () => {
  const router = express.Router();

  router.get(
    "/businesses/:id/catalog",
    asyncHandler(async (req, res) => {
      const rows = await catalogRepo.findAll(req.db, {
        activeOnly: true,
        search: req.query.search || undefined,
        category: req.query.category || undefined,
      });
      const imported = await productRepo.listCatalogIds(req.db, req.businessId);
      res.json(rows.map((item) => ({ ...item, imported: imported.has(item.id) })));
    })
  );

  router.get(
    "/businesses/:id/catalog/categories",
    asyncHandler(async (req, res) => {
      res.json(await catalogRepo.listCategories(req.db));
    })
  );

  return router;
};
