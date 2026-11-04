import express from "express";
import { authenticate, requireNotSuspended } from "../middleware/auth.js";
import { chatLimiter } from "../middleware/rateLimiter.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import chatService from "../src/services/chatService.js";

export default () => {
  const router = express.Router();

  router.post(
    "/chat/threads",
    authenticate,
    asyncHandler(async (req, res) => {
      res.json(await chatService.resolveThreadForReference(req.db, req.user, req.body || {}));
    })
  );

  router.get(
    "/chat/threads/:id/messages",
    authenticate,
    asyncHandler(async (req, res) => {
      res.json(await chatService.getMessages(req.db, req.user, req.params.id));
    })
  );

  router.post(
    "/chat/threads/:id/messages",
    authenticate,
    requireNotSuspended,
    chatLimiter,
    asyncHandler(async (req, res) => {
      res.status(201).json(
        await chatService.sendMessage(req.db, req.user, req.params.id, req.body || {})
      );
    })
  );

  router.post(
    "/chat/threads/:id/read",
    authenticate,
    asyncHandler(async (req, res) => {
      res.json(await chatService.markRead(req.db, req.user, req.params.id));
    })
  );

  router.get(
    "/chat/inbox",
    authenticate,
    asyncHandler(async (req, res) => {
      res.json(
        await chatService.listInbox(req.db, req.user, {
          scope: req.query.scope,
          businessId: req.query.business_id,
        })
      );
    })
  );

  router.get(
    "/chat/unread",
    authenticate,
    asyncHandler(async (req, res) => {
      res.json(
        await chatService.getUnread(req.db, req.user, {
          scope: req.query.scope,
          businessId: req.query.business_id,
        })
      );
    })
  );

  return router;
};
