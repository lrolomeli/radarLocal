import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const _dirname = path.dirname(fileURLToPath(import.meta.url));
const CATALOGS_DIR = path.join(_dirname, "../data/catalogs");
const SEED_NAME = "catalog-seed-v1";

const loadCatalogs = () => {
  if (!fs.existsSync(CATALOGS_DIR)) return [];
  return fs
    .readdirSync(CATALOGS_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(fs.readFileSync(path.join(CATALOGS_DIR, f), "utf8")))
    .filter((c) => Array.isArray(c.products));
};

const seedCatalog = async (pool) => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name VARCHAR PRIMARY KEY,
        executed_at TIMESTAMP DEFAULT now()
      )
    `);
    const { rows: applied } = await pool.query("SELECT name FROM schema_migrations WHERE name = $1", [SEED_NAME]);
    if (applied.length) {
      console.log(`  [seed] "${SEED_NAME}" already applied, skipping`);
      return;
    }

    const catalogs = loadCatalogs();
    let inserted = 0;
    let skipped = 0;

    for (const catalog of catalogs) {
      for (const p of catalog.products) {
        const category = p.category || null;
        const { rows: existing } = await pool.query(
          `SELECT id FROM catalog_products
           WHERE lower(name) = lower($1) AND COALESCE(category_name, '') = COALESCE($2, '') LIMIT 1`,
          [p.name, category]
        );
        if (existing.length) {
          skipped++;
          continue;
        }
        await pool.query(
          `INSERT INTO catalog_products (name, category_name, unit_key, image, suggested_price, active)
           VALUES ($1, $2, $3, $4, $5, true)`,
          [
            p.name,
            category,
            p.unit_key || "pieces",
            p.image || null,
            p.price ?? null,
          ]
        );
        inserted++;
      }
    }

    await pool.query("INSERT INTO schema_migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING", [SEED_NAME]);
    console.log(`  [seed] catalog seeded: ${inserted} inserted, ${skipped} skipped`);
  } catch (error) {
    console.error("  [seed] catalog seed error:", error.message);
    throw error;
  }
};

export default seedCatalog;