import cluster from "cluster";
import os from "os";
import { Pool } from "pg";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import path from "path";
import { fileURLToPath } from "url";

import runSetup from "../../db/setup.js";
import { apiLimiter, buildAll, shutdownRateLimitStore } from "../../middleware/rateLimiter.js";
import { channelCount, publishLocal, shutdownEvents } from "../../src/services/eventsService.js";
import driverService from "../../src/services/driverService.js";
import { alertUnacceptedOrders } from "../../src/services/orderAlerts.js";
import platformFeeService from "../../src/services/platformFeeService.js";
import { errorHandler } from "../../middleware/errorHandler.js";
import phoneRoutes from "../../routes/phone.js";
import authRoutes from "../../routes/auth.js";
import profileRoutes from "../../routes/profile.js";
import ordersRoutes from "../../routes/orders.js";
import orderRequestRoutes from "../../routes/orderRequests.js";
import chatRoutes from "../../routes/chat.js";
import driverRoutes from "../../routes/driver.js";
import superRoutes from "../../routes/super/index.js";
import adminRoutes from "../../routes/admin/index.js";
import businessesRoutes from "../../routes/businesses.js";
import couponRoutes from "../../routes/coupons.js";
import suggestionRoutes from "../../routes/suggestions.js";
import socialRoutes from "../../routes/social.js";
import socialContentRoutes from "../../routes/socialContent.js";
import businessRequestRoutes from "../../routes/businessRequests.js";
import marketRoutes from "../../routes/market.js";

const _filename = fileURLToPath(import.meta.url);
const _dirname = path.dirname(_filename);
const ASSETS_DIR = process.env.ASSETS_DIR || path.join(_dirname, "../../../frontend/dist");

let adminPool;

const SHUTDOWN_TIMEOUT = parseInt(process.env.SHUTDOWN_TIMEOUT_MS) || 10000;

export async function runPrimary() {
  const REQUIRED_ENV = ["JWT_SECRET", "DB_PASSWORD", "SUPER_ADMIN_SECURITY_KEY"];
  for (const key of REQUIRED_ENV) {
    if (!process.env[key] || process.env[key].startsWith("CHANGE_ME")) {
      console.error(`${key} is not set or still has a placeholder value. Set it in .env before starting.`);
      process.exit(1);
    }
  }

  adminPool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    max: 5,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 30000,
  });

  console.log("Starting DB setup...");
  console.time("db-setup");
  await runSetup(adminPool);
  console.timeEnd("db-setup");
  console.log("Setup complete. Starting workers...");

  const alertDb = (text, params) => adminPool.query(text, params);
  const alertTimer = setInterval(() => {
    alertUnacceptedOrders(alertDb).catch((err) =>
      console.error(`[order-alerts] ${err.message}`)
    );
  }, 60 * 1000);
  if (alertTimer.unref) alertTimer.unref();

  const numWorkers = parseInt(process.env.CLUSTER_WORKERS) || os.cpus().length;
  console.log(`Forking ${numWorkers} worker(s)...`);

  let started = 0;
  for (let i = 0; i < numWorkers; i++) {
    setTimeout(() => {
      const w = cluster.fork();
      console.log(`Forked worker ${i + 1}/${numWorkers} (pid ${w.process.pid})`);
      w.on("online", () => {
        started++;
        if (started === numWorkers) console.log(`All ${numWorkers} workers online`);
      });
    }, i * 1000);
  }

  cluster.on("exit", (worker) => {
    console.warn(`Worker ${worker.process.pid} exited. Restarting...`);
    setTimeout(() => cluster.fork(), 3000);
  });

  cluster.on("message", (worker, msg) => {
    if (!msg || msg.type !== "sse_publish") return;
    const message = {
      type: "sse_publish",
      channels: msg.channels,
      event: msg.event,
      data: msg.data,
    };
    for (const target of Object.values(cluster.workers)) {
      if (!target || target.id === worker.id || !target.isConnected()) continue;
      try {
        target.send(message);
      } catch {
        // El worker destino puede estar cerrándose.
      }
    }
  });

  process.on("SIGTERM", () => {
    console.log("SIGTERM received, draining workers gracefully...");
    clearInterval(alertTimer);
    const workers = Object.values(cluster.workers).filter(Boolean);
    let completed = 0;
    let drained = false;

    const forceKill = () => {
      if (drained) return;
      drained = true;
      console.warn(`Shutdown timeout. Force killing ${workers.length} worker(s)...`);
      for (const w of workers) w.kill();
      adminPool.end();
      shutdownRateLimitStore().then(() => process.exit(0));
    };

    setTimeout(forceKill, SHUTDOWN_TIMEOUT);

    cluster.on("message", (worker, msg) => {
      if (msg === "shutdown_complete") {
        completed++;
        console.log(`Worker ${worker.process.pid} drained (${completed}/${workers.length})`);
        if (completed === workers.length && !drained) {
          drained = true;
          console.log("All workers drained. Shutting down...");
          adminPool.end();
          shutdownRateLimitStore().then(() => process.exit(0));
        }
      }
    });

    for (const w of workers) {
      w.send("shutdown");
    }
  });
}

export function createExpressApp(pool) {
  const server = express();
  server.set("trust proxy", 1);
  server.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
  server.use(cors());
  server.use(express.json({
    limit: "5mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }));

  server.use((req, res, next) => {
    req.db = async (text, params) => {
      const client = await pool.connect();
      try {
        return await client.query(text, params);
      } finally {
        client.release();
      }
    };
    req.tx = async (fn) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn((text, params) => client.query(text, params));
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    };
    next();
  });

  if (process.env.NODE_ENV !== "development") server.use(apiLimiter);
  server.get("/robots.txt", (_req, res) => {
    const base = (process.env.APP_URL || "https://aytencargo.com").replace(/\/+$/, "");
    res.type("text/plain").send(
      `User-agent: *\nAllow: /\n\nDisallow: /admin\nDisallow: /super\nDisallow: /repartidor\nDisallow: /carrito\nDisallow: /cuenta\nDisallow: /mis-ordenes\nDisallow: /auth\nDisallow: /verify-email\nDisallow: /explorador\n\nSitemap: ${base}/sitemap.xml\n`
    );
  });

  server.use(express.static(ASSETS_DIR));

  server.get("/health", async (_, res) => {
    const result = {
      status: "ok",
      uptime: Math.floor(process.uptime()),
      worker: process.pid,
      sse_clients: channelCount(),
      postgres: "ok",
    };
    try {
      await pool.query("SELECT 1");
    } catch (error) {
      result.status = "degraded";
      result.postgres = "error";
      result.postgresError = error.message;
    }
    const statusCode = result.status === "ok" ? 200 : 503;
    res.status(statusCode).json(result);
  });

  server.get("/cp/:code", async (req, res) => {
    try {
      const r = await fetch(`https://cp.terio.dev/v1/codigos-postales/${req.params.code}`);
      if (!r.ok) return res.status(404).json({ error: "CP no encontrado" });
      const json = await r.json();
      const postcodes = (json.datos || []).map((d) => ({
        d_asenta: d.asentamiento,
        d_tipo_asenta: d.tipo_asentamiento,
        d_mnpio: d.municipio,
        d_estado: d.estado,
        d_ciudad: d.ciudad,
        d_cp: d.codigo_postal,
      }));
      res.json({ data: { postcodes } });
    } catch {
      res.status(502).json({ error: "Error al consultar el codigo postal" });
    }
  });

  server.get("/geocode", async (req, res) => {
    const key = process.env.GOOGLE_MAPS_API_KEY;
    if (!key || key.startsWith("CHANGE_ME")) {
      return res.status(500).json({ error: "GOOGLE_MAPS_API_KEY no configurado" });
    }
    const q = (req.query.q || "").trim();
    if (!q) return res.status(400).json({ error: "Falta el parametro q" });
    try {
      const r = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(q)}&components=country:MX&key=${key}`
      );
      if (!r.ok) return res.status(502).json({ error: "Error al consultar el geocoder" });
      const json = await r.json();
      if (!json.results || !json.results.length) return res.status(404).json({ error: "NO_RESULT" });
      const first = json.results[0];
      res.json({
        data: {
          lat: first.geometry?.location?.lat,
          lon: first.geometry?.location?.lng,
          display_name: first.formatted_address || "",
        },
        results: json.results.slice(0, 10).map((result) => {
          const a = (result.address_components || []).reduce((acc, c) => {
            if (!acc[c.types[0]]) acc[c.types[0]] = c.long_name;
            return acc;
          }, {});
          return {
            lat: result.geometry?.location?.lat,
            lon: result.geometry?.location?.lng,
            display_name: result.formatted_address || "",
            address: {
              street: a.route || "",
              postcode: a.postal_code || "",
              district: a.sublocality_level_1 || a.neighborhood || "",
              place: a.locality || a.administrative_area_level_2 || "",
              region: a.administrative_area_level_1 || "",
            },
          };
        }),
      });
    } catch {
      res.status(502).json({ error: "Error al consultar el geocoder" });
    }
  });

  server.get("/sitemap.xml", async (_req, res) => {
    const base = (process.env.APP_URL || "https://aytencargo.com").replace(/\/+$/, "");
    const { rows } = await pool.query(
      `SELECT slug, GREATEST(created_at, COALESCE(confirmed_at, created_at)) AS updated_at
       FROM businesses
       WHERE active = true AND profile_status IN ('community', 'active')
       ORDER BY updated_at DESC
       LIMIT 5000`
    );
    const staticUrls = [
      ["/", "1.0"],
      ["/negocios", "0.9"],
      ["/feed", "0.8"],
      ["/mercado", "0.7"],
      ["/mapa", "0.6"],
      ["/explorador", "0.5"],
    ];
    const escape = (value) =>
      String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const urls = [
      ...staticUrls.map(
        ([path, priority]) =>
          `<url><loc>${base}${path}</loc><priority>${priority}</priority></url>`
      ),
      ...rows.map(
        (row) =>
          `<url><loc>${base}/${escape(row.slug)}</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>`
      ),
    ];
    res
      .type("application/xml")
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join(
          "\n"
        )}\n</urlset>`
      );
  });

  server.use("/api", phoneRoutes());
  server.use("/api", authRoutes());
  server.use("/api", profileRoutes());
  server.use("/api", ordersRoutes());
  server.use("/api", orderRequestRoutes());
  server.use("/api", chatRoutes());
  server.use("/api", driverRoutes());
  server.use("/api/_super", superRoutes());
  server.use("/api/admin", adminRoutes());
  server.use("/api", businessesRoutes());
  server.use("/api", businessRequestRoutes());
  server.use("/api", couponRoutes());
  server.use("/api", suggestionRoutes());
  server.use("/api", socialRoutes());
  server.use("/api", socialContentRoutes());
  server.use("/api", marketRoutes());

  server.get("*", (req, res) => {
    if (req.headers.accept && req.headers.accept.includes("text/html") && !req.path.startsWith("/api/")) {
      return res.sendFile("index.html", { root: ASSETS_DIR });
    }
    res.status(404).json({ error: "Not found" });
  });

  server.use(errorHandler);
  return server;
}

export function startWorker(pool) {
  const driverOffersTimer = setInterval(() => {
    driverService
      .expireDriverOffers((text, params) => pool.query(text, params))
      .catch((err) => console.error(`[driver-offers] ${err.message}`));
  }, 60 * 1000);
  if (driverOffersTimer.unref) driverOffersTimer.unref();

  const businessCommissionTimer = setInterval(() => {
    platformFeeService
      .suspendOverdue((text, params) => pool.query(text, params))
      .catch((err) => console.error(`[business-commission] ${err.message}`));
  }, 6 * 60 * 60 * 1000);
  if (businessCommissionTimer.unref) businessCommissionTimer.unref();

  process.on("uncaughtException", (err) => {
    console.error(`[worker ${process.pid}] Uncaught exception: ${err.message}`);
    console.error(err.stack);
    process.exit(1);
  });
  process.on("unhandledRejection", (reason) => {
    console.error(`[worker ${process.pid}] Unhandled rejection: ${reason}`);
  });

  pool.on("error", (err) => {
    console.error(`[worker ${process.pid}] Pool error: ${err.message}`);
  });

  buildAll();

  const server = createExpressApp(pool);

  (async () => {
    try {
      await pool.query("SELECT 1");
    } catch (err) {
      console.error(`[worker ${process.pid}] PG connection failed: ${err.message}`);
      process.exit(1);
    }
  })();

  const PORT = process.env.PORT || 5000;
  const httpServer = server.listen(PORT, (err) => {
    if (err) {
      console.error(`[worker ${process.pid}] Failed to listen: ${err.message}`);
      process.exit(1);
    }
    console.log(`[worker ${process.pid}] Ready on port ${PORT}`);
  });

  process.on("SIGTERM", () => {
    console.log(`[worker ${process.pid}] SIGTERM received, shutting down gracefully...`);
    clearInterval(driverOffersTimer);
    shutdownEvents();
    httpServer.close(async () => {
      console.log(`[worker ${process.pid}] HTTP server closed`);
      pool.end();
      process.exit(0);
    });
  });

  process.on("message", (msg) => {
    if (msg && msg.type === "sse_publish") {
      publishLocal(msg.channels, msg.event, msg.data);
      return;
    }
    if (msg === "shutdown") {
      console.log(`[worker ${process.pid}] Shutdown signal received from primary, draining...`);
      shutdownEvents();
      httpServer.close(async () => {
        console.log(`[worker ${process.pid}] HTTP server closed after primary shutdown signal`);
        pool.end();
        process.send("shutdown_complete");
      });
    }
  });
}

export function startWorkerPool() {
  const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    max: parseInt(process.env.DB_POOL_PER_WORKER) || 20,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 30000,
  });
  return pool;
}
