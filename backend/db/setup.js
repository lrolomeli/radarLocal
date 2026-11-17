import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const _filename = fileURLToPath(import.meta.url);
const _dirname = path.dirname(_filename);

const MIGRATIONS = [
  { name: "init-schema", file: "init.sql" },
  { name: "order-number-seq", file: "migrations/order-number-seq.sql" },
  { name: "notifications", file: "migrations/notifications.sql" },
  { name: "business-category", file: "migrations/business-category.sql" },
  { name: "address-int-num-notes", file: "migrations/address-int-num-notes.sql" },
  { name: "users-driver-request", file: "migrations/users-driver-request.sql" },
  { name: "pricing-commission", file: "migrations/pricing-commission.sql" },
  { name: "delivery-fee", file: "migrations/delivery-fee.sql" },
  { name: "reputation", file: "migrations/reputation.sql" },
  { name: "order-flow", file: "migrations/order-flow.sql" },
  { name: "driver-reputation", file: "migrations/driver-reputation.sql" },
  { name: "product-stock", file: "migrations/product-stock.sql" },
  { name: "business-reputation-exempt", file: "migrations/business-reputation-exempt.sql" },
  { name: "reputation-level-curve", file: "migrations/reputation-level-curve.sql" },
  { name: "fraud-reports", file: "migrations/fraud-reports.sql" },
  { name: "drop-public-price", file: "migrations/drop-public-price.sql" },
  { name: "driver-batch-orders", file: "migrations/driver-batch-orders.sql" },
  { name: "twilio-message-events", file: "migrations/twilio-message-events.sql" },
  { name: "groupings", file: "migrations/groupings.sql" },
  { name: "grouping-products", file: "migrations/grouping-products.sql" },
  { name: "product-options", file: "migrations/product-options.sql" },
  { name: "order-variant-label", file: "migrations/order-variant-label.sql" },
  { name: "pricing-mode", file: "migrations/pricing-mode.sql" },
  { name: "business-orders-paused", file: "migrations/business-orders-paused.sql" },
  { name: "pricing-mode-default", file: "migrations/pricing-mode-default.sql" },
  { name: "first-order-promo", file: "migrations/first-order-promo.sql" },
  { name: "coupons", file: "migrations/coupons.sql" },
  { name: "welcome-loyalty-coupons", file: "migrations/welcome-loyalty-coupons.sql" },
  { name: "delivery-flat-rate", file: "migrations/delivery-flat-rate.sql" },
  { name: "delivery-block-config", file: "migrations/delivery-block-config.sql" },
  { name: "order-max-items", file: "migrations/order-max-items.sql" },
  { name: "business-delivery-time", file: "migrations/business-delivery-time.sql" },
  { name: "order-pending-alert", file: "migrations/order-pending-alert.sql" },
  { name: "welcome-coupon-backfill", file: "migrations/welcome-coupon-backfill.sql" },
  { name: "orders-created-index", file: "migrations/orders-created-index.sql" },
  { name: "product-display-order", file: "migrations/product-display-order.sql" },
  { name: "business-self-service", file: "migrations/business-self-service.sql" },
  { name: "business-direct-sales", file: "migrations/business-direct-sales.sql" },
  { name: "order-fulfillment-channel", file: "migrations/order-fulfillment-channel.sql" },
  { name: "business-menu-images", file: "migrations/business-menu-images.sql" },
  { name: "drop-global-catalog", file: "migrations/drop-global-catalog.sql" },
  { name: "email-otp", file: "migrations/email-otp.sql" },
  { name: "reset-second-factors", file: "migrations/reset-second-factors.sql" },
  { name: "offices", file: "migrations/offices.sql" },
  { name: "drop-business-delivery-range", file: "migrations/drop-business-delivery-range.sql" },
  { name: "driver-zone-pricing", file: "migrations/driver-zone-pricing.sql" },
  { name: "order-driver-offer", file: "migrations/order-driver-offer.sql" },
  { name: "driver-level-rating", file: "migrations/driver-level-rating.sql" },
  { name: "driver-level-points", file: "migrations/driver-level-points.sql" },
  { name: "order-auto-assign", file: "migrations/order-auto-assign.sql" },
  { name: "commission-mode", file: "migrations/commission-mode.sql" },
  { name: "business-commissions-pickup", file: "migrations/business-commissions-pickup.sql" },
  { name: "commission-mode-default-driver-risk", file: "migrations/commission-mode-default-driver-risk.sql" },
  { name: "pending-order-estimate-wait-bonus", file: "migrations/pending-order-estimate-wait-bonus.sql" },
  { name: "suggestions", file: "migrations/suggestions.sql" },
  { name: "business-catalog-images", file: "migrations/business-catalog-images.sql" },
  { name: "business-home-order", file: "migrations/business-home-order.sql" },
  { name: "business-intelligence", file: "migrations/business-intelligence.sql" },
  { name: "business-consent", file: "migrations/business-consent.sql" },
  { name: "platform-fee", file: "migrations/platform-fee.sql" },
  { name: "platform-fee-rate-5", file: "migrations/platform-fee-rate-5.sql" },
  { name: "order-requests", file: "migrations/order-requests.sql" },
  { name: "chat", file: "migrations/chat.sql" },
  { name: "business-delivery-pickup", file: "migrations/business-delivery-pickup.sql" },
  { name: "social-users-businesses", file: "migrations/social-users-businesses.sql" },
  { name: "social-content", file: "migrations/social-content.sql" },
  { name: "social-places-explorers", file: "migrations/social-places-explorers.sql" },
  { name: "social-requests", file: "migrations/social-requests.sql" },
  { name: "market-purchases", file: "migrations/market-purchases.sql" },
  { name: "drop-legacy-delivery", file: "migrations/drop-legacy-delivery.sql" },
];

const runSetup = async (pool) => {
  try {
    // Create schema_migrations table if not exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name VARCHAR PRIMARY KEY,
        executed_at TIMESTAMP DEFAULT now()
      )
    `);

    // Get already applied migrations
    const { rows: applied } = await pool.query("SELECT name FROM schema_migrations");
    const appliedSet = new Set(applied.map((r) => r.name));

    for (const migration of MIGRATIONS) {
      if (appliedSet.has(migration.name)) {
        console.log(`  [db] Migration "${migration.name}" already applied, skipping`);
        continue;
      }

      const sqlPath = path.join(_dirname, migration.file);
      if (!fs.existsSync(sqlPath)) {
        console.warn(`  [db] Migration file not found: ${migration.file}, skipping`);
        continue;
      }

      console.log(`  [db] Applying migration "${migration.name}"...`);
      const sql = fs.readFileSync(sqlPath, "utf8");
      await pool.query(sql);
      await pool.query(
        "INSERT INTO schema_migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING",
        [migration.name]
      );
      console.log(`  [db] Migration "${migration.name}" applied`);
    }

    console.log("  [db] All migrations complete");
  } catch (error) {
    console.error("  [db] Setup error:", error.message);
    throw error;
  }
};

export default runSetup;
