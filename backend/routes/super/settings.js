import express from "express";
import { authenticate, requireSuperAdmin } from "../../middleware/auth.js";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import settingsRepo from "../../src/repositories/settingsRepository.js";
import productRepo from "../../src/repositories/productRepository.js";

export default () => {
  const router = express.Router();

  router.use(authenticate, requireSuperAdmin);

  router.get("/settings", asyncHandler(async (req, res) => {
    const all = await settingsRepo.getAll(req.db);
    const commissionRate = await settingsRepo.getCommissionRate(req.db);
    res.json({ ...all, commission_rate: commissionRate });
  }));

  router.put("/settings", asyncHandler(async (req, res) => {
    const { commission_rate: commissionRate } = req.body || {};
    if (commissionRate === undefined) {
      return res.status(400).json({ error: "Nada que actualizar" });
    }
    const rate = parseFloat(commissionRate);
    if (Number.isNaN(rate) || rate < 0 || rate > 100) {
      return res.status(400).json({ error: "La comisión debe estar entre 0 y 100" });
    }

    await req.tx(async (q) => {
      await settingsRepo.set(q, "commission_rate", rate);
      await productRepo.recomputePublicPrices(q, rate);
    });

    res.json({ commission_rate: rate });
  }));

  return router;
};
