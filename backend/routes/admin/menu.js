import express from "express";
import multer from "multer";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import { MAX_UPLOAD_BYTES, imageFileFilter } from "../../helpers/images.js";
import businessRepo from "../../src/repositories/businessRepository.js";
import businessMenuService from "../../src/services/businessMenuService.js";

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

  router.get(
    "/businesses/:id/menu",
    asyncHandler(async (req, res) => {
      res.json(await businessMenuService.list(req.db, req.businessId));
    })
  );

  router.post(
    "/businesses/:id/menu",
    upload.array("images", businessMenuService.MAX_MENU_PAGES),
    asyncHandler(async (req, res) => {
      const business = await findBusiness(req, res);
      if (!business) return;
      const images = await req.tx((q) =>
        businessMenuService.addImages(q, business, req.files)
      );
      res.status(201).json(images);
    })
  );

  router.put(
    "/businesses/:id/menu/order",
    asyncHandler(async (req, res) => {
      const images = await req.tx((q) =>
        businessMenuService.reorder(q, req.businessId, req.body.image_ids)
      );
      res.json(images);
    })
  );

  router.delete(
    "/businesses/:id/menu/:imageId",
    asyncHandler(async (req, res) => {
      const images = await businessMenuService.removeImage(
        req.db,
        req.businessId,
        req.params.imageId
      );
      res.json(images);
    })
  );

  return router;
};
