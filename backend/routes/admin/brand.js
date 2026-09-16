import express from "express";
import multer from "multer";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import { saveImageFile } from "../../helpers/images.js";
import businessRepo from "../../src/repositories/businessRepository.js";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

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

  router.put(
    "/businesses/:id/brand",
    asyncHandler(async (req, res) => {
      const business = await findBusiness(req, res);
      if (!business) return;

      const fields = {};
      if (req.body.name !== undefined) {
        const name = String(req.body.name).trim();
        if (!name) return res.status(400).json({ error: "El nombre es requerido" });
        if (name.length > 150) return res.status(400).json({ error: "El nombre es muy largo" });
        fields.name = name;
      }
      if (req.body.description !== undefined) {
        if (String(req.body.description).length > 1000) {
          return res.status(400).json({ error: "La descripción no puede exceder 1000 caracteres" });
        }
        fields.description = String(req.body.description || "");
      }
      if (req.body.logo !== undefined) fields.logo = req.body.logo || null;
      if (req.body.banner !== undefined) fields.banner = req.body.banner || null;

      res.json(await businessRepo.update(req.db, business.id, fields));
    })
  );

  router.post(
    "/businesses/:id/brand/logo",
    upload.single("image"),
    asyncHandler(async (req, res) => {
      const business = await findBusiness(req, res);
      if (!business) return;
      if (!req.file) return res.status(400).json({ error: "No se envió ninguna imagen" });
      const url = await saveImageFile(req.file, business.slug, "logo");
      await businessRepo.update(req.db, business.id, { logo: url });
      res.json({ url });
    })
  );

  router.post(
    "/businesses/:id/brand/banner",
    upload.single("image"),
    asyncHandler(async (req, res) => {
      const business = await findBusiness(req, res);
      if (!business) return;
      if (!req.file) return res.status(400).json({ error: "No se envió ninguna imagen" });
      const url = await saveImageFile(req.file, business.slug, "banner");
      await businessRepo.update(req.db, business.id, { banner: url });
      res.json({ url });
    })
  );

  return router;
};
