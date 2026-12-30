SET @liquidaciones_sala_live = IF(
  EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pedidos' AND COLUMN_NAME = 'live_sala_id'
  ),
  'DO 0',
  'ALTER TABLE pedidos ADD COLUMN live_sala_id VARCHAR(20) CHARACTER SET ascii COLLATE ascii_bin NULL,
   ADD INDEX idx_pedidos_live_sala_fecha (live, live_sala_id, creado_en)'
);
PREPARE liquidaciones_sala_live FROM @liquidaciones_sala_live;
EXECUTE liquidaciones_sala_live;
DEALLOCATE PREPARE liquidaciones_sala_live;

UPDATE pedidos
SET live_sala_id = SUBSTRING_INDEX(comentario_id, ':', 1)
WHERE live_sala_id IS NULL AND live IS NOT NULL
  AND comentario_id REGEXP '^[1-9][0-9]{0,19}:[1-9][0-9]{0,19}$';
