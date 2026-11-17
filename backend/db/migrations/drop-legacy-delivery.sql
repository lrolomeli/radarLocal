-- Fase 3: elimina las tablas legacy de repartidores, comisión, fraude y oficinas.
-- Las columnas históricas se conservan por ahora para no romper pedidos antiguos;
-- se eliminarán en una migración de limpieza posterior.

DROP TABLE IF EXISTS business_commission_payments CASCADE;
DROP TABLE IF EXISTS business_commission_charges CASCADE;
DROP TABLE IF EXISTS platform_fee_payments CASCADE;
DROP TABLE IF EXISTS platform_fee_charges CASCADE;
DROP TABLE IF EXISTS fraud_reports CASCADE;
DROP TABLE IF EXISTS driver_ratings CASCADE;
DROP TABLE IF EXISTS drivers CASCADE;
DROP TABLE IF EXISTS offices CASCADE;
