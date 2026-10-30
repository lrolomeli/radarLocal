import express from "express";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import suggestionRepo from "../../src/repositories/suggestionRepository.js";

export default () => {
  const router = express.Router();

  router.get(
    "/suggestions",
    asyncHandler(async (req, res) => {
      res.json(await suggestionRepo.listSuggestions(req.db, { search: req.query.q }));
    })
  );

  return router;
};
