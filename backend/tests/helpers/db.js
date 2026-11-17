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
  "market_purchase_reports",
  "market_purchases",
  "post_reports",
  "review_reports",
  "place_reports",
  "post_likes",
  "post_comments",
  "posts",
  "review_votes",
  "reviews",
  "follows",
  "saved_businesses",
  "business_list_items",
  "business_lists",
  "place_confirmations",
  "explorer_events",
  "explorer_badges",
  "business_registration_requests",
  "invite_tokens",
  "chat_reads",
  "chat_messages",
  "chat_threads",
  "notifications",
  "order_requests",
  "external_sales",
  "driver_ratings",
  "order_products",
  "orders",
  "coupon_redemptions",
  "coupons",
  "products",
  "categories",
  "business_members",
  "business_claims",
  "legal_acceptances",
  "drivers",
  "businesses",
  "addresses",
  "phone_verifications",
  "email_verifications",
  "password_reset_tokens",
  "twilio_message_events",
  "email_otp_codes",
  "offices",
  "suggestions",
  "users",
];

export async function resetData(pool) {
  await pool.query(`TRUNCATE ${DATA_TABLES.join(", ")} RESTART IDENTITY CASCADE`);
  await pool.query(
    `INSERT INTO settings (key, value) VALUES
       ('driver_notify_radius_km','5'),
       ('commission_rate','0'),
       ('commission_mode','driver_risk'),
       ('store_commission_rate','0'),
       ('business_commission_rate','0'),
       ('business_commission_grace_days','7'),
       ('business_commission_auto_suspend','1'),
       ('delivery_block_meters','100'),
       ('delivery_block_price','4'),
       ('order_max_items','1000'),
       ('reputation_base_limit','125'),
       ('reputation_limit_step','25'),
       ('reputation_max_order','1000'),
       ('driver_max_active_orders','3'),
       ('driver_stall_timeout_minutes','30'),
       ('driver_offer_timeout_minutes','10'),
       ('loyalty_coupon_orders','5'),
       ('late_night_modal_enabled','1'),
       ('late_night_modal_title','¿Te lo llevamos de la tienda?'),
       ('late_night_modal_body','¿Es tarde y no quieres salir? ¿Ya es la quinta vez que te mandan a la tienda? ¿Tienes trabajo que terminar?

Dinos qué necesitas que te llevemos de la tienda. No te limites por 5 pesos.'),
       ('late_night_modal_cta','Abrir tienda de abarrotes'),
       ('late_night_modal_business_slug','tiendita-abarrotes')
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`
  );
  await pool.query(
    `INSERT INTO coupons (code, description, business_id, active, expires_at, covers_service, system_kind)
     VALUES
       ('AYT-BIENVENIDA','Envío y servicio gratis de bienvenida',NULL,true,NULL,true,'welcome'),
       ('AYT-LEALTAD','Envío gratis de lealtad',NULL,true,NULL,false,'loyalty')
     ON CONFLICT (code) DO NOTHING`
  );
  await pool.query(
    `INSERT INTO unit_definitions (key, name, short_label, step, decimals, is_preset, active, sort_order)
     VALUES ('pieces','Pieza','pz',1,0,true,true,1), ('kg','Kilo','kg',0.25,2,true,true,2)
     ON CONFLICT (key) DO NOTHING`
  );
}

export const all = async (pool, text, params) => (await pool.query(text, params)).rows;
