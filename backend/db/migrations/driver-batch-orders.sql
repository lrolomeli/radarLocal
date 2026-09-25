-- Driver multi-order batching, stalled-order timeout and Aytencargo office.
-- driver_max_active_orders: cap of simultaneous active deliveries per driver.
-- driver_stall_timeout_minutes: an active order (accepted/at_store/on_the_way)
--   with no status change for this long is released back to pending and the
--   driver loses 1 reputation point. `arrived` is excluded (fraud flow).
-- office_*: where drivers must return unfulfilled/fraud orders.

INSERT INTO settings (key, value) VALUES
  ('driver_max_active_orders', '3'),
  ('driver_stall_timeout_minutes', '30'),
  ('office_address', ''),
  ('office_latitude', ''),
  ('office_longitude', '')
ON CONFLICT (key) DO NOTHING;
