import express from "express";
import { asyncHandler } from "../../src/utils/asyncHandler.js";
import businessRequestService from "../../src/services/businessRequestService.js";

export default () => {
  const router = express.Router();

  router.get(
    "/business-requests",
    asyncHandler(async (req, res) => {
      const data = await businessRequestService.listRequests(req.db, req.query);
      res.json({ data });
    })
  );

  router.put(
    "/business-requests/:id",
    asyncHandler(async (req, res) => {
      const data = await businessRequestService.updateRequest(
        req.db,
        req.user.uid,
        req.params.id,
        req.body
      );
      res.json({ data });
    })
  );

  router.get(
    "/invites",
    asyncHandler(async (req, res) => {
      const data = await businessRequestService.listInvites(req.db);
      res.json({ data });
    })
  );

  router.post(
    "/invites",
    asyncHandler(async (req, res) => {
      const data = await businessRequestService.createInvite(
        req.db,
        req.user.uid,
        req.body
      );
      res.status(201).json({ data });
    })
  );

  router.delete(
    "/invites/:id",
    asyncHandler(async (req, res) => {
      const data = await businessRequestService.revokeInvite(req.db, req.params.id);
      res.json({ data });
    })
  );

  return router;
};
