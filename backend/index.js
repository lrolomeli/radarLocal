import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
const _dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(_dirname, "../.env"), quiet: true });

import cluster from "cluster";

const { runPrimary, startWorkerPool, startWorker } = await import("./src/boot/worker.js");

process.on("unhandledRejection", (err) => {
  console.error(`[${new Date().toISOString()}] [process] Unhandled Rejection:`, err?.message || err);
});
process.on("uncaughtException", (err) => {
  console.error(`[${new Date().toISOString()}] [process] Uncaught Exception:`, err?.message || err);
});

if (cluster.isPrimary) {
  runPrimary();
} else {
  const pool = startWorkerPool();
  startWorker(pool);
}
