import express from "express";
import multer from "multer";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import externalSalesService from "../../src/services/externalSalesService.js";
import { ValidationError } from "../../src/errors/AppError.js";
import { parseDate } from "../../helpers/analytics.js";

const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const parsePositiveInt = (value) => {
  const parsed = parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
};

const parseFilters = (query = {}) => ({
  from: parseDate(query.from),
  to: parseDate(query.to),
  businessId: parsePositiveInt(query.business_id),
  channel: String(query.channel || "").trim() || undefined,
  q: String(query.q || "").trim() || undefined,
});

const isTruthy = (value) => value === true || value === "1" || value === "true";

export default () => {
  const router = express.Router();

  router.get("/external-sales", asyncHandler(async (req, res) => {
    const limit = Math.min(Math.max(parsePositiveInt(req.query.limit) || 50, 1), 100);
    const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
    res.json(
      await externalSalesService.list(req.db, parseFilters(req.query), { limit, offset })
    );
  }));

  router.post("/external-sales", asyncHandler(async (req, res) => {
    res.status(201).json(await externalSalesService.create(req.db, req.body, req.user));
  }));

  router.put("/external-sales/:id", asyncHandler(async (req, res) => {
    res.json(await externalSalesService.update(req.db, req.params.id, req.body));
  }));

  router.delete("/external-sales/:id", asyncHandler(async (req, res) => {
    res.json(await externalSalesService.remove(req.db, req.params.id));
  }));

  router.post(
    "/external-sales/import",
    csvUpload.single("file"),
    asyncHandler(async (req, res) => {
      if (!req.file?.buffer) {
        throw new ValidationError("Adjunta un archivo CSV", "missing_file");
      }
      const dryRun =
        isTruthy(req.query.dry_run) || isTruthy(req.body?.dry_run);
      const preview = await externalSalesService.parseCsv(req.db, req.file.buffer);

      if (dryRun) {
        return res.json({
          dry_run: true,
          total: preview.total,
          valid: preview.valid.length,
          imported: 0,
          errors: preview.errors,
        });
      }

      if (preview.errors.length) {
        return res.status(400).json({
          error: `El CSV tiene ${preview.errors.length} fila(s) con errores; corrígelas antes de importar`,
          code: "csv_validation_failed",
          total: preview.total,
          valid: preview.valid.length,
          imported: 0,
          errors: preview.errors,
        });
      }

      const imported = await req.tx((q) =>
        externalSalesService.bulkCreate(q, preview.valid, req.user)
      );
      res.json({
        dry_run: false,
        total: preview.total,
        valid: preview.valid.length,
        imported,
        errors: [],
      });
    })
  );

  return router;
};
