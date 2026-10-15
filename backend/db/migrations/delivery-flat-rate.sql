-- Delivery distance is now a flat rate per 100 m block (ceil(distance_m / 100) * 5)
-- and product/kg fees are fixed in code. The old configurable tariffs are obsolete.
DELETE FROM settings
WHERE key IN ('delivery_meters_per_peso', 'delivery_peso_per_product', 'delivery_peso_per_kg');
