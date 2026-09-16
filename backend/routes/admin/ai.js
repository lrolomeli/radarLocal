import express from "express";
import multer from "multer";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import unitRepo from "../../src/repositories/unitRepository.js";
import categoryRepo from "../../src/repositories/categoryRepository.js";
import aiService from "../../src/services/aiService.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

export default () => {
  const router = express.Router();

  router.get("/businesses/:id/ai/status", (_req, res) => {
    res.json({ configured: aiService.isConfigured(), model: aiService.MODEL() });
  });

  router.post(
    "/businesses/:id/ai/parse-catalog",
    asyncHandler(async (req, res) => {
      const { text } = req.body;
      const units = await unitRepo.findAll(req.db, { activeOnly: true });
      const categories = await categoryRepo.findAll(req.db, req.businessId);
      const products = await aiService.parseCatalog(
        text,
        units,
        categories.map((c) => c.name)
      );
      res.json({ products });
    })
  );

  router.post(
    "/businesses/:id/ai/extract-text",
    upload.single("image"),
    asyncHandler(async (req, res) => {
      if (!req.file) return res.status(400).json({ error: "No se envió ninguna imagen" });
      const result = await aiService.extractTextFromImage(req.file.buffer, req.file.mimetype);
      res.json(result);
    })
  );

  return router;
};
