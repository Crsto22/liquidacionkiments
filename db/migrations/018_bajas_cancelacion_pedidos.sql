SET @agregar_intencion_baja = IF(
  EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()
    AND TABLE_NAME='bajas_comprobantes' AND COLUMN_NAME='tipo_baja'),
  'DO 0',
  'ALTER TABLE bajas_comprobantes
    ADD tipo_baja ENUM(''CORRECCION'',''CANCELACION'') NOT NULL DEFAULT ''CORRECCION'',
    ADD pedidos_cancelacion JSON NULL');
PREPARE agregar_intencion_baja FROM @agregar_intencion_baja;
EXECUTE agregar_intencion_baja;
DEALLOCATE PREPARE agregar_intencion_baja;
