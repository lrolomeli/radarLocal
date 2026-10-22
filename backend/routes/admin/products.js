import express from "express";
import multer from "multer";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import businessRepo from "../../src/repositories/businessRepository.js";
import productRepo from "../../src/repositories/productRepository.js";
import productService from "../../src/services/productService.js";
import { MAX_UPLOAD_BYTES, imageFileFilter } from "../../helpers/images.js";

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter: imageFileFilter,
});

const csvUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

const findBusiness = async (req, res) => {
  const business = await businessRepo.findById(req.db, req.businessId);
  if (!business) {
    res.status(404).json({ error: "Negocio no encontrado" });
    return null;
  }
  return business;
};

export default () => {
  const router = express.Router();

  router.get(
    "/businesses/:id/products",
    asyncHandler(async (req, res) => {
      const products = await productRepo.findAll(req.db, req.businessId, {
        search: req.query.search || undefined,
        categoryId: req.query.category_id ? parseInt(req.query.category_id, 10) : undefined,
        availableOnly: req.query.available === "true",
        featuredOnly: req.query.featured === "true",
      });
      res.json(products);
    })
  );

  router.get(
    "/businesses/:id/products/csv",
    asyncHandler(async (req, res) => {
      const products = await productRepo.findAll(req.db, req.businessId);
      const csv = productService.productsToCsv(products);
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="productos.csv"');
      res.send(csv);
    })
  );

  router.post(
    "/businesses/:id/products/csv",
    csvUpload.single("file"),
    asyncHandler(async (req, res) => {
      const business = await findBusiness(req, res);
      if (!business) return;

      let rows;
      try {
        if (req.file) rows = productService.parseCsvBuffer(req.file.buffer);
        else if (Array.isArray(req.body.rows)) rows = req.body.rows;
        else return res.status(400).json({ error: "Envía un archivo CSV o un arreglo de filas" });
      } catch (err) {
        return res.status(400).json({ error: `CSV inválido: ${err.message}` });
      }
      if (!rows.length) return res.status(400).json({ error: "El CSV no contiene filas" });

      const result = await productService.importCsvRows(req.db, business, rows);
      res.json(result);
    })
  );

  router.post(
    "/businesses/:id/products/bulk",
    asyncHandler(async (req, res) => {
      const business = await findBusiness(req, res);
      if (!business) return;

      const { action, ids, available, products } = req.body;
      if (action === "create") {
        if (!Array.isArray(products) || !products.length) {
          return res.status(400).json({ error: "No se enviaron productos" });
        }
        const result = await productService.createBatch(req.db, business, products);
        return res.status(201).json(result);
      }

      const parsedIds = Array.isArray(ids) ? ids.map((id) => parseInt(id, 10)).filter(Boolean) : [];
      if (!parsedIds.length) return res.status(400).json({ error: "No se enviaron productos" });

      if (action === "delete") {
        const deleted = await productRepo.bulkDelete(req.db, req.businessId, parsedIds);
        return res.json({ deleted });
      }
      if (action === "set_available") {
        const updated = await productRepo.bulkSetAvailability(
          req.db,
          req.businessId,
          parsedIds,
          available !== false
        );
        return res.json({ updated });
      }
      res.status(400).json({ error: "Acción inválida" });
    })
  );

  router.post(
    "/businesses/:id/products/import-from-catalog",
    asyncHandler(async (req, res) => {
      const business = await findBusiness(req, res);
      if (!business) return;
      const items = Array.isArray(req.body.items) ? req.body.items : req.body.products;
      const result = await productService.importFromCatalog(req.db, business, items);
      if (result.error) return res.status(400).json({ error: result.error });
      res.status(201).json(result);
    })
  );

  router.post(
    "/businesses/:id/products",
    imageUpload.single("image"),
    asyncHandler(async (req, res) => {
      const business = await findBusiness(req, res);
      if (!business) return;
      const result = await productService.createProduct(req.db, business, req.body, req.file);
      if (result.error) return res.status(400).json({ error: result.error });
      res.status(201).json(result.product);
    })
  );

  router.put(
    "/businesses/:id/products/order",
    asyncHandler(async (req, res) => {
      const ids = Array.isArray(req.body.ids) ? req.body.ids : null;
      if (!ids || !ids.length) {
        return res.status(400).json({ error: "No se enviaron productos" });
      }
      const result = await req.tx((query) => productRepo.reorder(query, req.businessId, ids));
      if (result.error) return res.status(400).json({ error: "Productos inválidos" });
      res.json(result);
    })
  );

  router.put(
    "/businesses/:id/products/:productId",
    imageUpload.single("image"),
    asyncHandler(async (req, res) => {
      const business = await findBusiness(req, res);
      if (!business) return;
      const result = await productService.updateProduct(
        req.db,
        business,
        req.params.productId,
        req.body,
        req.file
      );
      if (result.notFound) return res.status(404).json({ error: "Producto no encontrado" });
      if (result.error) return res.status(400).json({ error: result.error });
      res.json(result.product);
    })
  );

  router.delete(
    "/businesses/:id/products/:productId",
    asyncHandler(async (req, res) => {
      const removed = await productRepo.remove(req.db, req.params.productId, req.businessId);
      if (!removed) return res.status(404).json({ error: "Producto no encontrado" });
      res.json({ deleted: true });
    })
  );

  return router;
};
