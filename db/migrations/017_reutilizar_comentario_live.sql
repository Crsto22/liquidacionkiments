SET @comentario_reutilizable = IF(
  EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE()
    AND TABLE_NAME='pedidos' AND INDEX_NAME='uq_pedidos_comentario'),
  'ALTER TABLE pedidos DROP INDEX uq_pedidos_comentario, ADD KEY idx_pedidos_comentario (comentario_id)',
  'DO 0');
PREPARE comentario_reutilizable FROM @comentario_reutilizable;
EXECUTE comentario_reutilizable;
DEALLOCATE PREPARE comentario_reutilizable;
