/**
 * Synthetic monitoring script
 * Runs periodic health checks on the production application.
 * Can be scheduled via cron or run as a standalone check.
 *
 * Usage:
 *   node scripts/synthetic-check.js
 *   BASE_URL=https://delivery.aytencargo.com node scripts/synthetic-check.js
 *   VERBOSE=false node scripts/synthetic-check.js  # Quiet mode
 */

const BASE_URL = process.env.BASE_URL || "http://localhost:5000";
const TIMEOUT = 10000;
const VERBOSE = process.env.VERBOSE !== "false";

const results = [];

async function check(name, fn) {
  const start = Date.now();
  try {
    const result = await Promise.race([
      fn(),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), TIMEOUT)),
    ]);
    const duration = Date.now() - start;
    results.push({ name, status: "ok", duration, detail: result });
    if (VERBOSE) console.log(`✅ ${name} (${duration}ms)`);
  } catch (err) {
    const duration = Date.now() - start;
    results.push({ name, status: "fail", duration, detail: err.message });
    if (VERBOSE) {
      console.error(`❌ ${name} (${duration}ms): ${err.message}`);
    }
  }
}

async function httpCheck(method, url, expectedStatus = 200) {
  const res = await fetch(url, { method });
  if (res.status !== expectedStatus) {
    throw new Error(`Expected ${expectedStatus}, got ${res.status}`);
  }
  return res.status;
}

async function run() {
  if (VERBOSE) {
    console.log(`\n🔍 Synthetic check started at ${new Date().toISOString()}`);
    console.log(`   Target: ${BASE_URL}\n`);
  }

  await check("Health endpoint", () =>
    httpCheck("GET", `${BASE_URL}/health`)
  );

  await check("Public config", () =>
    httpCheck("GET", `${BASE_URL}/api/config`)
  );

  await check("Businesses directory", () =>
    httpCheck("GET", `${BASE_URL}/api/businesses`)
  );

  await check("Featured businesses", () =>
    httpCheck("GET", `${BASE_URL}/api/businesses/featured`)
  );

  const failed = results.filter(r => r.status === "fail");
  const passed = results.length - failed.length;
  const avgDuration = results.reduce((sum, r) => sum + r.duration, 0) / results.length;

  if (VERBOSE) {
    console.log(`\n📊 Summary:`);
    console.log(`   Total: ${results.length}`);
    console.log(`   Passed: ${passed}`);
    console.log(`   Failed: ${failed.length}`);
    console.log(`   Avg response: ${Math.round(avgDuration)}ms`);
  }

  if (failed.length > 0) {
    if (VERBOSE) {
      console.log(`\n⚠️  Failed checks:`);
      failed.forEach(r => console.log(`   - ${r.name}: ${r.detail}`));
    } else {
      console.log(`Synthetic: ${passed}/${results.length} passed, ${failed.length} failed`);
      failed.forEach(r => console.log(`  FAIL: ${r.name}`));
    }
  } else {
    if (!VERBOSE) {
      console.log(`Synthetic: ${results.length}/${results.length} passed`);
    }
  }

  if (failed.length > 0) {
    process.exit(1);
  }
}

run().catch(err => {
  console.error("Fatal error:", err.message);
  process.exit(1);
});
