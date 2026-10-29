-- ecomdelivery DB schema
-- All tables in `public` schema (single global DB, no multi-tenant)

-- Migration tracking
CREATE TABLE IF NOT EXISTS schema_migrations (
  name VARCHAR PRIMARY KEY,
  executed_at TIMESTAMP DEFAULT now()
);

-- ─── USERS ───────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS users (
  uid VARCHAR PRIMARY KEY,
  phone VARCHAR(10) UNIQUE NOT NULL,
  email VARCHAR UNIQUE,
  password_hash VARCHAR NOT NULL,
  first_name VARCHAR NOT NULL DEFAULT '',
  last_name VARCHAR NOT NULL DEFAULT '',
  phone_verified BOOLEAN DEFAULT false,
  email_verified BOOLEAN DEFAULT false,
  is_super_admin BOOLEAN DEFAULT false,
  suspended BOOLEAN DEFAULT false,
  suspension_reason TEXT,
  totp_secret VARCHAR,
  totp_enabled BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT now()
);

-- ─── BUSINESSES ──────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS businesses (
  id SERIAL PRIMARY KEY,
  slug VARCHAR UNIQUE NOT NULL,
  name VARCHAR NOT NULL,
  description TEXT DEFAULT '',
  logo VARCHAR,
  banner VARCHAR,
  address JSONB DEFAULT '{}',
  hours JSONB DEFAULT '{}',
  timezone VARCHAR DEFAULT 'America/Mexico_City',
  delivery_time_estimate VARCHAR(120),
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT now()
);

CREATE TABLE IF NOT EXISTS business_members (
  user_id VARCHAR REFERENCES users(uid) ON DELETE CASCADE,
  business_id INTEGER REFERENCES businesses(id) ON DELETE CASCADE,
  role VARCHAR DEFAULT 'admin',
  created_at TIMESTAMP DEFAULT now(),
  PRIMARY KEY (user_id, business_id)
);

-- ─── DRIVERS ─────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS drivers (
  user_id VARCHAR PRIMARY KEY REFERENCES users(uid) ON DELETE CASCADE,
  active BOOLEAN DEFAULT false,
  is_available BOOLEAN DEFAULT false,
  base_latitude NUMERIC(9,6),
  base_longitude NUMERIC(9,6),
  service_radius_km NUMERIC(5,2) NOT NULL DEFAULT 0.5,
  delivery_base_fee NUMERIC(10,2) NOT NULL DEFAULT 5,
  delivery_price_per_km NUMERIC(10,2) NOT NULL DEFAULT 20,
  delivery_distance_factor NUMERIC(4,2) NOT NULL DEFAULT 2,
  delivery_min_fee NUMERIC(10,2) NOT NULL DEFAULT 10,
  delivery_max_fee NUMERIC(10,2),
  level INTEGER NOT NULL DEFAULT 0,
  level_points NUMERIC(12,2) NOT NULL DEFAULT 0,
  rating_sum INTEGER NOT NULL DEFAULT 0,
  rating_count INTEGER NOT NULL DEFAULT 0,
  reputation_penalty_count INTEGER NOT NULL DEFAULT 0,
  rating_average NUMERIC(4,2) GENERATED ALWAYS AS (
    CASE
      WHEN rating_count > 0 THEN
        GREATEST(
          0,
          LEAST(
            5,
            ROUND((rating_sum::numeric / rating_count) - (0.5 * reputation_penalty_count), 2)
          )
        )
      ELSE NULL
    END
  ) STORED,
  created_at TIMESTAMP DEFAULT now()
);

-- ─── UNIT DEFINITIONS (global, managed by super admin) ───────────────────────

CREATE TABLE IF NOT EXISTS unit_definitions (
  id SERIAL PRIMARY KEY,
  key VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(50) NOT NULL DEFAULT '',
  short_label VARCHAR(10) NOT NULL DEFAULT '',
  step NUMERIC(10,3) NOT NULL DEFAULT 1,
  decimals INTEGER NOT NULL DEFAULT 0,
  is_preset BOOLEAN NOT NULL DEFAULT false,
  active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- Presets (seeded once)
INSERT INTO unit_definitions (key, name, short_label, step, decimals, is_preset, active, sort_order)
VALUES
  ('pieces', 'Pieza', 'pz', 1, 0, true, true, 1),
  ('kg', 'Kilo', 'kg', 0.25, 2, true, true, 2),
  ('l', 'Litro', 'l', 0.25, 2, true, true, 3),
  ('ml', 'Mililitro', 'ml', 1, 0, true, true, 4),
  ('caja', 'Caja', 'cja', 1, 0, true, true, 5)
ON CONFLICT (key) DO NOTHING;

-- ─── CATEGORIES (per business) ───────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  business_id INTEGER REFERENCES businesses(id) ON DELETE CASCADE,
  name VARCHAR NOT NULL
);

-- ─── GROUPINGS (per business) ────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS groupings (
  id SERIAL PRIMARY KEY,
  business_id INTEGER REFERENCES businesses(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  image VARCHAR,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_groupings_business ON groupings(business_id);

-- ─── PRODUCTS (per business) ─────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  business_id INTEGER REFERENCES businesses(id) ON DELETE CASCADE,
  category_id INTEGER REFERENCES categories(id),
  name VARCHAR NOT NULL,
  description TEXT DEFAULT '',
  sku VARCHAR,
  price NUMERIC(10,2) NOT NULL,
  unit_key VARCHAR(20) NOT NULL DEFAULT 'pieces',
  image VARCHAR,
  images JSONB DEFAULT '[]',
  available BOOLEAN DEFAULT true,
  is_featured BOOLEAN DEFAULT false,
  stock NUMERIC(10,3),
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_products_business ON products(business_id);
CREATE INDEX IF NOT EXISTS idx_products_business_order ON products(business_id, display_order, id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_business_sku ON products(business_id, sku) WHERE sku IS NOT NULL;

-- ─── GROUPING PRODUCTS (many-to-many) ────────────────────────────────────────

CREATE TABLE IF NOT EXISTS grouping_products (
  grouping_id INTEGER NOT NULL REFERENCES groupings(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT now(),
  PRIMARY KEY (grouping_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_grouping_products_product ON grouping_products(product_id);

-- ─── PRODUCT OPTIONS (attributes/variants, descriptive only) ─────────────────

CREATE TABLE IF NOT EXISTS product_option_types (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  sort_order INT DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_option_types_product ON product_option_types(product_id);

CREATE TABLE IF NOT EXISTS product_option_values (
  id SERIAL PRIMARY KEY,
  option_type_id INTEGER NOT NULL REFERENCES product_option_types(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  sort_order INT DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_option_values_type ON product_option_values(option_type_id);

-- ─── ADDRESSES ───────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS addresses (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR REFERENCES users(uid) ON DELETE CASCADE,
  label VARCHAR,
  street VARCHAR,
  ext_num VARCHAR,
  colonia VARCHAR,
  city VARCHAR,
  zip VARCHAR,
  latitude NUMERIC(9,6),
  longitude NUMERIC(9,6),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_addresses_user ON addresses(user_id);

-- ─── ORDERS ──────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  order_number VARCHAR UNIQUE NOT NULL,
  user_id VARCHAR REFERENCES users(uid),
  business_id INTEGER REFERENCES businesses(id),
  driver_id VARCHAR REFERENCES users(uid),
  requested_driver_id VARCHAR REFERENCES users(uid),
  driver_offer_expires_at TIMESTAMP,
  status VARCHAR DEFAULT 'pending',
  address_id INTEGER REFERENCES addresses(id),
  items_count INTEGER NOT NULL DEFAULT 0,
  subtotal NUMERIC(10,2) NOT NULL DEFAULT 0,
  delivery_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
  total NUMERIC(10,2) NOT NULL DEFAULT 0,
  driver_points_awarded NUMERIC(8,2) NOT NULL DEFAULT 0,
  driver_points_finalized BOOLEAN NOT NULL DEFAULT false,
  payment_method VARCHAR DEFAULT 'cash',
  unfulfilled_reason TEXT,
  accepted_at TIMESTAMP,
  delivered_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_business ON orders(business_id);
CREATE INDEX IF NOT EXISTS idx_orders_driver ON orders(driver_id);
CREATE INDEX IF NOT EXISTS idx_orders_requested_driver ON orders(requested_driver_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

CREATE TABLE IF NOT EXISTS driver_ratings (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  driver_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  customer_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_driver_ratings_driver ON driver_ratings(driver_id);
CREATE INDEX IF NOT EXISTS idx_driver_ratings_customer ON driver_ratings(customer_id);

-- Legible order numbers: AYT-000123
CREATE SEQUENCE IF NOT EXISTS order_number_seq START 1;

-- ─── ORDER PRODUCTS ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS order_products (
  order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER,
  name VARCHAR NOT NULL,
  unit_key VARCHAR(20) NOT NULL DEFAULT 'pieces',
  quantity NUMERIC(10,3) NOT NULL,
  price NUMERIC(10,2) NOT NULL,
  subtotal NUMERIC(10,2) NOT NULL,
  note TEXT,
  variant_label TEXT,
  stock_tracked BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_order_products_order ON order_products(order_id);

-- ─── PHONE VERIFICATIONS ─────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS phone_verifications (
  id SERIAL PRIMARY KEY,
  phone VARCHAR(20) NOT NULL,
  code VARCHAR(20),
  expires_at TIMESTAMP NOT NULL,
  verified BOOLEAN DEFAULT false,
  token VARCHAR(64),
  created_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_phone_ver_phone ON phone_verifications(phone);
CREATE INDEX IF NOT EXISTS idx_phone_ver_token ON phone_verifications(token) WHERE token IS NOT NULL;

-- ─── EMAIL VERIFICATIONS ─────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS email_verifications (
  id SERIAL PRIMARY KEY,
  uid VARCHAR REFERENCES users(uid) ON DELETE CASCADE,
  email VARCHAR,
  token VARCHAR(64) UNIQUE NOT NULL,
  used BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT now(),
  expires_at TIMESTAMP NOT NULL
);

-- ─── PASSWORD RESET TOKENS ───────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id SERIAL PRIMARY KEY,
  uid VARCHAR REFERENCES users(uid) ON DELETE CASCADE,
  token VARCHAR(64) UNIQUE NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  used BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT now()
);

-- ─── SETTINGS (global platform key/value) ────────────────────────────────────

CREATE TABLE IF NOT EXISTS settings (
  key VARCHAR PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);

-- Default settings
INSERT INTO settings (key, value) VALUES
  ('base_delivery_fee', '10'),
  ('fee_items_step', '7'),
  ('driver_notify_radius_km', '0.5'),
  ('driver_offer_timeout_minutes', '10')
ON CONFLICT (key) DO NOTHING;
