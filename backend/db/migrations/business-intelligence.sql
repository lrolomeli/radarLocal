-- Inteligencia de negocio: ventas externas (WhatsApp y otros canales) e índices de analítica.
CREATE TABLE IF NOT EXISTS external_sales (
  id SERIAL PRIMARY KEY,
  business_id INTEGER REFERENCES businesses(id) ON DELETE SET NULL,
  channel VARCHAR(20) NOT NULL DEFAULT 'whatsapp',
  sale_date DATE NOT NULL,
  amount NUMERIC(10,2) NOT NULL,
  cost NUMERIC(10,2) NOT NULL DEFAULT 0,
  items_count INTEGER,
  customer_name VARCHAR(120),
  customer_phone VARCHAR(30),
  description TEXT,
  notes TEXT,
  reference VARCHAR(120),
  source VARCHAR(10) NOT NULL DEFAULT 'manual',
  created_by VARCHAR REFERENCES users(uid) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now(),
  CONSTRAINT external_sales_amount_check CHECK (amount >= 0),
  CONSTRAINT external_sales_cost_check CHECK (cost >= 0),
  CONSTRAINT external_sales_channel_check CHECK (channel IN ('whatsapp', 'phone', 'instagram', 'facebook', 'other')),
  CONSTRAINT external_sales_source_check CHECK (source IN ('manual', 'csv'))
);

CREATE INDEX IF NOT EXISTS idx_external_sales_date ON external_sales(sale_date DESC);
CREATE INDEX IF NOT EXISTS idx_external_sales_business ON external_sales(business_id, sale_date);

CREATE INDEX IF NOT EXISTS idx_orders_delivered_at ON orders(delivered_at) WHERE status = 'delivered';
CREATE INDEX IF NOT EXISTS idx_orders_business_delivered ON orders(business_id, delivered_at);
CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders(status, created_at);
CREATE INDEX IF NOT EXISTS idx_order_products_product ON order_products(product_id);

INSERT INTO settings (key, value) VALUES
  ('valuation_revenue_multiple_low', '2'),
  ('valuation_revenue_multiple_high', '6'),
  ('valuation_gmv_multiple_low', '0.3'),
  ('valuation_gmv_multiple_high', '1')
ON CONFLICT (key) DO NOTHING;
