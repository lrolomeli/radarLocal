import express from "express";
import { authenticateOptional } from "../middleware/auth.js";
import { suggestionLimiter } from "../middleware/rateLimiter.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import { ValidationError } from "../src/errors/AppError.js";
import suggestionRepo from "../src/repositories/suggestionRepository.js";

const MAX_MESSAGE = 2000;
const MAX_NAME = 120;
const MAX_CONTACT = 200;

const parseSuggestion = (body) => {
  const message = String(body?.message || "").trim();
  if (!message) {
    throw new ValidationError("Escribe tu sugerencia", "suggestion_message_required");
  }
  if (message.length > MAX_MESSAGE) {
    throw new ValidationError(
      `La sugerencia no puede pasar de ${MAX_MESSAGE} caracteres`,
      "suggestion_message_too_long"
    );
  }

  const name = String(body?.name || "").trim();
  if (name.length > MAX_NAME) {
    throw new ValidationError("El nombre es demasiado largo", "suggestion_name_too_long");
  }

  const contact = String(body?.contact || "").trim();
  if (contact.length > MAX_CONTACT) {
    throw new ValidationError("El contacto es demasiado largo", "suggestion_contact_too_long");
  }

  return { name: name || null, contact: contact || null, message };
};

export default () => {
  const router = express.Router();

  router.post(
    "/suggestions",
    suggestionLimiter,
    authenticateOptional,
    asyncHandler(async (req, res) => {
      const data = parseSuggestion(req.body || {});
      const saved = await suggestionRepo.createSuggestion(req.db, {
        ...data,
        userId: req.user?.uid || null,
      });
      res.status(201).json({ ok: true, id: saved.id, created_at: saved.created_at });
    })
  );

  return router;
};
