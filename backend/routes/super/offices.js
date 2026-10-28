import express from "express";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import officeService from "../../src/services/officeService.js";

export default () => {
  const router = express.Router();

  router.get("/offices", asyncHandler(async (req, res) => {
    res.json(await officeService.list(req.db));
  }));

  router.post("/offices", asyncHandler(async (req, res) => {
    res.status(201).json(await officeService.create(req.db, req.body));
  }));

  router.put("/offices/:id", asyncHandler(async (req, res) => {
    res.json(await officeService.update(req.db, req.params.id, req.body));
  }));

  router.delete("/offices/:id", asyncHandler(async (req, res) => {
    res.json(await officeService.remove(req.db, req.params.id));
  }));

  return router;
};
