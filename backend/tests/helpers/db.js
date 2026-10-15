import { Pool } from "pg";

const baseConfig = () => ({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

export const TEST_DB = process.env.TEST_DB_NAME;

export async function ensureTestDatabase() {
  const admin = new Pool({ ...baseConfig(), database: process.env.DB_ADMIN_DB || "postgres" });
  try {
    const { rows } = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [TEST_DB]);
    if (!rows.length) {
      await admin.query(`CREATE DATABASE "${TEST_DB}"`);
    }
  } finally {
    await admin.end();
  }
}

export const createTestPool = () => new Pool({ ...baseConfig(), database: TEST_DB, max: 3 });

const DATA_TABLES = [
  "notifications",
  "order_products",
  "orders",
  "coupon_redemptions",
  "coupons",
  "products",
  "categories",
  "catalog_products",
  "business_members",
  "drivers",
  "businesses",
  "addresses",
  "phone_verifications",
  "email_verifications",
  "password_reset_tokens",
  "twilio_message_events",
  "users",
];

export async function resetData(pool) {
  await pool.query(`TRUNCATE ${DATA_TABLES.join(", ")} RESTART IDENTITY CASCADE`);
  await pool.query(
    `INSERT INTO settings (key, value) VALUES
       ('driver_notify_radius_km','5'),
       ('commission_rate','0'),
       ('delivery_meters_per_peso','25'),
       ('delivery_peso_per_product','1'),
       ('delivery_peso_per_kg','2'),
       ('reputation_base_limit','125'),
       ('reputation_limit_step','25'),
       ('reputation_max_order','1000'),
       ('driver_max_active_orders','3'),
       ('driver_stall_timeout_minutes','30'),
       ('first_order_promo_enabled','false'),
       ('office_address',''),
       ('office_latitude',''),
       ('office_longitude','')
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`
  );
  await pool.query(
    `INSERT INTO unit_definitions (key, name, short_label, step, decimals, is_preset, active, sort_order)
     VALUES ('pieces','Pieza','pz',1,0,true,true,1), ('kg','Kilo','kg',0.25,2,true,true,2)
     ON CONFLICT (key) DO NOTHING`
  );
}

export const all = async (pool, text, params) => (await pool.query(text, params)).rows;
