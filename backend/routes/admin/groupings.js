import express from "express";
import multer from "multer";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import { validate } from "../../helpers/validate.js";
import businessRepo from "../../src/repositories/businessRepository.js";
import groupingService from "../../src/services/groupingService.js";
import { MAX_UPLOAD_BYTES, imageFileFilter } from "../../helpers/images.js";

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter: imageFileFilter,
});

const createRules = validate({ name: { required: true, maxLength: 150 } });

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
    "/businesses/:id/groupings",
    asyncHandler(async (req, res) => {
      res.json(await groupingService.listGroupings(req.db, req.businessId));
    })
  );

  router.get(
    "/businesses/:id/groupings/:groupId",
    asyncHandler(async (req, res) => {
      res.json(await groupingService.getGrouping(req.db, req.businessId, req.params.groupId));
    })
  );

  router.post(
    "/businesses/:id/groupings",
    imageUpload.single("image"),
    createRules,
    asyncHandler(async (req, res) => {
      const business = await findBusiness(req, res);
      if (!business) return;
      const grouping = await groupingService.createGrouping(
        req.db,
        business,
        req.body,
        req.file
      );
      res.status(201).json(grouping);
    })
  );

  router.put(
    "/businesses/:id/groupings/:groupId",
    imageUpload.single("image"),
    asyncHandler(async (req, res) => {
      const business = await findBusiness(req, res);
      if (!business) return;
      const grouping = await groupingService.updateGrouping(
        req.db,
        business,
        req.params.groupId,
        req.body,
        req.file
      );
      res.json(grouping);
    })
  );

  router.delete(
    "/businesses/:id/groupings/:groupId",
    asyncHandler(async (req, res) => {
      const deleteProducts = req.query.deleteProducts === "true";
      await groupingService.deleteGrouping(
        req.db,
        { id: req.businessId },
        req.params.groupId,
        deleteProducts
      );
      res.json({ message: "Agrupador eliminado" });
    })
  );

  router.put(
    "/businesses/:id/groupings/:groupId/products",
    asyncHandler(async (req, res) => {
      const { product_ids: productIds } = req.body;
      if (!Array.isArray(productIds)) {
        return res.status(400).json({ error: "product_ids debe ser un arreglo" });
      }
      await groupingService.replaceProductsInGrouping(
        req.db,
        req.businessId,
        req.params.groupId,
        productIds
      );
      res.json({ message: "Productos actualizados en el agrupador" });
    })
  );

  return router;
};
