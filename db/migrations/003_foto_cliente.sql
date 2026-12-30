SET @liquidaciones_migracion_foto = IF(
  EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'clientes' AND COLUMN_NAME = 'foto_ruta'
  ),
  'DO 0',
  'ALTER TABLE clientes ADD COLUMN foto_ruta VARCHAR(80) NULL'
);
PREPARE liquidaciones_foto_cliente FROM @liquidaciones_migracion_foto;
EXECUTE liquidaciones_foto_cliente;
DEALLOCATE PREPARE liquidaciones_foto_cliente;
