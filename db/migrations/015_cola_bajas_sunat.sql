SET @columna_baja_envio = IF(
  EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()
    AND TABLE_NAME='bajas_comprobantes' AND COLUMN_NAME='envio_iniciado_en'),
  'DO 0', 'ALTER TABLE bajas_comprobantes ADD COLUMN envio_iniciado_en TIMESTAMP(3) NULL');
PREPARE agregar_baja_envio FROM @columna_baja_envio;
EXECUTE agregar_baja_envio;
DEALLOCATE PREPARE agregar_baja_envio;

SET @indice_baja_envio = IF(
  EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE()
    AND TABLE_NAME='bajas_comprobantes' AND INDEX_NAME='idx_bajas_cola'),
  'DO 0', 'ALTER TABLE bajas_comprobantes ADD KEY idx_bajas_cola (ambiente,estado,creado_en,id)');
PREPARE agregar_baja_indice FROM @indice_baja_envio;
EXECUTE agregar_baja_indice;
DEALLOCATE PREPARE agregar_baja_indice;
