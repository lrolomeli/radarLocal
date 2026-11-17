import express from "express";
import { authenticate, authenticateOptional } from "../middleware/auth.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import socialService from "../src/services/socialService.js";

export default () => {
  const router = express.Router();

  // ── Reseñas ────────────────────────────────────────────────────────────────
  router.get(
    "/businesses/:id/reviews",
    authenticateOptional,
    asyncHandler(async (req, res) => {
      const data = await socialService.listReviews(
        req.db,
        req.params.id,
        req.user?.uid || null,
        req.query
      );
      res.json({ data });
    })
  );

  router.post(
    "/businesses/:id/reviews",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await socialService.createReview(
        req.db,
        req.user.uid,
        req.params.id,
        req.body
      );
      res.status(201).json({ data });
    })
  );

  router.put(
    "/reviews/:id",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await socialService.updateReview(
        req.db,
        req.user.uid,
        req.params.id,
        req.body
      );
      res.json({ data });
    })
  );

  router.delete(
    "/reviews/:id",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await socialService.deleteReview(req.db, req.user.uid, req.params.id);
      res.json({ data });
    })
  );

  router.post(
    "/reviews/:id/vote",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await socialService.voteReview(req.db, req.user.uid, req.params.id);
      res.json({ data });
    })
  );

  // ── Feed y publicaciones ───────────────────────────────────────────────────
  router.get(
    "/feed",
    authenticateOptional,
    asyncHandler(async (req, res) => {
      const data = await socialService.listFeed(req.db, req.user?.uid || null, req.query);
      res.json({ data });
    })
  );

  router.get(
    "/posts",
    authenticateOptional,
    asyncHandler(async (req, res) => {
      const data = await socialService.listFeed(req.db, req.user?.uid || null, req.query);
      res.json({ data });
    })
  );

  router.get(
    "/businesses/:id/posts",
    authenticateOptional,
    asyncHandler(async (req, res) => {
      const data = await socialService.listBusinessPosts(
        req.db,
        req.params.id,
        req.user?.uid || null,
        req.query
      );
      res.json({ data });
    })
  );

  router.post(
    "/posts",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await socialService.createPost(req.db, req.user.uid, req.body);
      res.status(201).json({ data });
    })
  );

  router.delete(
    "/posts/:id",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await socialService.deletePost(req.db, req.user.uid, req.params.id);
      res.json({ data });
    })
  );

  router.post(
    "/posts/:id/like",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await socialService.toggleLike(req.db, req.user.uid, req.params.id);
      res.json({ data });
    })
  );

  router.get(
    "/posts/:id/comments",
    authenticateOptional,
    asyncHandler(async (req, res) => {
      const data = await socialService.listComments(
        req.db,
        req.params.id,
        req.user?.uid || null
      );
      res.json({ data });
    })
  );

  router.post(
    "/posts/:id/comments",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await socialService.createComment(
        req.db,
        req.user.uid,
        req.params.id,
        req.body
      );
      res.status(201).json({ data });
    })
  );

  router.delete(
    "/comments/:id",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await socialService.deleteComment(req.db, req.user.uid, req.params.id);
      res.json({ data });
    })
  );

  // ── Grafo social ───────────────────────────────────────────────────────────
  router.post(
    "/follows",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await socialService.follow(req.db, req.user.uid, req.body);
      res.json({ data });
    })
  );

  router.delete(
    "/follows",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await socialService.unfollow(req.db, req.user.uid, {
        ...req.body,
        ...req.query,
      });
      res.json({ data });
    })
  );

  router.get(
    "/businesses/:id/social",
    authenticateOptional,
    asyncHandler(async (req, res) => {
      const data = await socialService.getBusinessSocial(
        req.db,
        req.params.id,
        req.user?.uid || null
      );
      res.json({ data });
    })
  );

  router.post(
    "/saved",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await socialService.save(req.db, req.user.uid, req.body);
      res.json({ data });
    })
  );

  router.delete(
    "/saved/:businessId",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await socialService.unsave(
        req.db,
        req.user.uid,
        req.params.businessId
      );
      res.json({ data });
    })
  );

  router.get(
    "/saved",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await socialService.listSaved(req.db, req.user.uid);
      res.json({ data });
    })
  );

  // ── Listas ─────────────────────────────────────────────────────────────────
  router.get(
    "/lists",
    authenticateOptional,
    asyncHandler(async (req, res) => {
      const data = await socialService.listLists(
        req.db,
        req.user?.uid || null,
        req.query
      );
      res.json({ data });
    })
  );

  router.get(
    "/lists/:slug",
    authenticateOptional,
    asyncHandler(async (req, res) => {
      const data = await socialService.getList(req.db, req.params.slug);
      res.json({ data });
    })
  );

  router.post(
    "/lists",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await socialService.createList(req.db, req.user.uid, req.body);
      res.status(201).json({ data });
    })
  );

  router.post(
    "/lists/:id/items",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await socialService.addListItem(
        req.db,
        req.user.uid,
        req.params.id,
        req.body
      );
      res.json({ data });
    })
  );

  router.delete(
    "/lists/:id/items/:businessId",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await socialService.removeListItem(
        req.db,
        req.user.uid,
        req.params.id,
        req.params.businessId
      );
      res.json({ data });
    })
  );

  // ── Perfiles y reportes ────────────────────────────────────────────────────
  router.get(
    "/profiles/:uid",
    authenticateOptional,
    asyncHandler(async (req, res) => {
      const data = await socialService.getProfile(
        req.db,
        req.params.uid,
        req.user?.uid || null
      );
      res.json({ data });
    })
  );

  router.post(
    "/reports",
    authenticate,
    asyncHandler(async (req, res) => {
      const data = await socialService.report(req.db, req.user.uid, req.body);
      res.status(201).json({ data });
    })
  );

  return router;
};
