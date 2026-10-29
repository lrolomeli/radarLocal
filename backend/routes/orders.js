import express from "express";
import jwt from "jsonwebtoken";
import { authenticate, requireNotSuspended, JWT_SECRET } from "../middleware/auth.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import { subscribe } from "../src/services/eventsService.js";
import orderService from "../src/services/orderService.js";
import driverRatingService from "../src/services/driverRatingService.js";

export default () => {
  const router = express.Router();

  router.post(
    "/orders/quote",
    authenticate,
    requireNotSuspended,
    asyncHandler(async (req, res) => {
      const quote = await orderService.quote(req.db, req.user, req.body);
      res.json(quote);
    })
  );

  router.post(
    "/orders",
    authenticate,
    requireNotSuspended,
    asyncHandler(async (req, res) => {
      const { order, business } = await orderService.create(req.db, req.tx, req.user, req.body);
      res.status(201).json({ ...order, business });
    })
  );

  router.get(
    "/orders/mine",
    authenticate,
    asyncHandler(async (req, res) => {
      res.json(await orderService.listMine(req.db, req.user));
    })
  );

  router.get(
    "/orders/available-drivers",
    authenticate,
    asyncHandler(async (req, res) => {
      res.json(await orderService.listAvailableDrivers(req.db, req.user, req.query));
    })
  );

  router.get(
    "/orders/:id",
    authenticate,
    asyncHandler(async (req, res) => {
      res.json(await orderService.getOrder(req.db, req.user, req.params.id));
    })
  );

  router.put(
    "/orders/:id",
    authenticate,
    requireNotSuspended,
    asyncHandler(async (req, res) => {
      const order = await orderService.update(req.db, req.tx, req.user, req.params.id, req.body);
      res.json(order);
    })
  );

  router.post(
    "/orders/:id/cancel",
    authenticate,
    asyncHandler(async (req, res) => {
      res.json(await orderService.cancel(req.db, req.tx, req.user, req.params.id));
    })
  );

  router.post(
    "/orders/:id/rating",
    authenticate,
    asyncHandler(async (req, res) => {
      res.status(201).json(
        await driverRatingService.rateOrder(req.db, req.tx, req.user, req.params.id, req.body)
      );
    })
  );

  router.get("/events", asyncHandler(async (req, res) => {
    const token = req.query.token || (req.headers.authorization || "").replace("Bearer ", "");
    if (!token) return res.status(401).json({ error: "Token requerido" });

    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch {
      return res.status(401).json({ error: "Token inválido o expirado" });
    }

    const { rows: users } = await req.db(
      "SELECT is_super_admin FROM public.users WHERE uid = $1",
      [decoded.uid]
    );
    if (!users.length) return res.status(401).json({ error: "Usuario no encontrado" });

    const channels = [`user:${decoded.uid}`];
    if (users[0].is_super_admin) channels.push("super");

    const { rows: members } = await req.db(
      "SELECT business_id FROM public.business_members WHERE user_id = $1",
      [decoded.uid]
    );
    for (const member of members) channels.push(`business:${member.business_id}`);

    const { rows: drivers } = await req.db(
      "SELECT active FROM public.drivers WHERE user_id = $1",
      [decoded.uid]
    );
    if (drivers[0]?.active) {
      channels.push("drivers", `driver:${decoded.uid}`);
    }

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    if (typeof res.flushHeaders === "function") res.flushHeaders();

    const unsubscribe = subscribe(res, channels);
    req.on("close", unsubscribe);
    req.on("aborted", unsubscribe);
  }));

  return router;
};
