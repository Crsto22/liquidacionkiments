SET @columna_envio = IF(
  EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()
    AND TABLE_NAME='comprobantes_beta' AND COLUMN_NAME='envio_iniciado_en'),
  'DO 0', 'ALTER TABLE comprobantes_beta ADD COLUMN envio_iniciado_en TIMESTAMP(3) NULL');
PREPARE agregar_envio FROM @columna_envio;
EXECUTE agregar_envio;
DEALLOCATE PREPARE agregar_envio;

SET @indice_envio = IF(
  EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE()
    AND TABLE_NAME='comprobantes_beta' AND INDEX_NAME='idx_comprobantes_cola'),
  'DO 0', 'ALTER TABLE comprobantes_beta ADD KEY idx_comprobantes_cola (estado,emision,id)');
PREPARE agregar_indice FROM @indice_envio;
EXECUTE agregar_indice;
DEALLOCATE PREPARE agregar_indice;

SET @columna_envio = IF(
  EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()
    AND TABLE_NAME='comprobantes_produccion' AND COLUMN_NAME='envio_iniciado_en'),
  'DO 0', 'ALTER TABLE comprobantes_produccion ADD COLUMN envio_iniciado_en TIMESTAMP(3) NULL');
PREPARE agregar_envio FROM @columna_envio;
EXECUTE agregar_envio;
DEALLOCATE PREPARE agregar_envio;

SET @indice_envio = IF(
  EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE()
    AND TABLE_NAME='comprobantes_produccion' AND INDEX_NAME='idx_comprobantes_cola'),
  'DO 0', 'ALTER TABLE comprobantes_produccion ADD KEY idx_comprobantes_cola (estado,emision,id)');
PREPARE agregar_indice FROM @indice_envio;
EXECUTE agregar_indice;
DEALLOCATE PREPARE agregar_indice;
