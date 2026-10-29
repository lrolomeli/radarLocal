-- El rango de entrega de Aytencargo deja de depender del negocio.
-- La distancia/precio será definida por el repartidor en una fase posterior.
ALTER TABLE businesses DROP COLUMN IF EXISTS delivery_max_distance_km;
