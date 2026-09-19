-- Delivery fee is composed of a distance component and a per-product component:
--   distance fee = ceil(distance_meters / delivery_meters_per_peso)
--   product fee  = sum(unit_key = 'kg' ? delivery_peso_per_kg * quantity
--                                        : delivery_peso_per_product * quantity)

INSERT INTO settings (key, value) VALUES
  ('delivery_meters_per_peso', '25'),
  ('delivery_peso_per_product', '1'),
  ('delivery_peso_per_kg', '2')
ON CONFLICT (key) DO NOTHING;
