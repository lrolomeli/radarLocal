import express from "express";
import multer from "multer";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import { saveImageFile, MAX_UPLOAD_BYTES, imageFileFilter } from "../../helpers/images.js";
import businessRepo from "../../src/repositories/businessRepository.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter: imageFileFilter,
});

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
