-- Maximum number of items (sum of quantities) allowed per order.
INSERT INTO settings (key, value) VALUES ('order_max_items', '10')
ON CONFLICT (key) DO NOTHING;
