CREATE TABLE IF NOT EXISTS grupos_cobro (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  cliente_id BIGINT UNSIGNED NULL,
  creado_por INT UNSIGNED NOT NULL,
  creado_en TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT fk_grupos_cobro_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @liquidaciones_migracion_cobro = IF(
  EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pedidos' AND COLUMN_NAME = 'grupo_cobro_id'
  ),
  'DO 0',
  'ALTER TABLE pedidos ADD COLUMN grupo_cobro_id BIGINT UNSIGNED NULL,
     ADD INDEX idx_pedidos_grupo_cobro (grupo_cobro_id),
     ADD CONSTRAINT fk_pedidos_grupo_cobro FOREIGN KEY (grupo_cobro_id) REFERENCES grupos_cobro (id)'
);
PREPARE liquidaciones_grupo_cobro FROM @liquidaciones_migracion_cobro;
EXECUTE liquidaciones_grupo_cobro;
DEALLOCATE PREPARE liquidaciones_grupo_cobro;

CREATE TABLE IF NOT EXISTS movimientos_cobro (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  grupo_id BIGINT UNSIGNED NOT NULL,
  clave_registro CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  tipo ENUM('Abono','Devolucion','Reversion') NOT NULL,
  monto_centimos BIGINT UNSIGNED NOT NULL,
  metodo_pago ENUM('Yape','Plin','Transferencia') NULL,
  codigo_operacion VARCHAR(100) NULL,
  fecha_operacion DATE NULL,
  movimiento_origen_id BIGINT UNSIGNED NULL,
  registrado_por INT UNSIGNED NOT NULL,
  registrado_en TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_movimientos_cobro_clave (clave_registro),
  UNIQUE KEY uq_movimientos_cobro_origen (movimiento_origen_id),
  KEY idx_movimientos_cobro_grupo (grupo_id, id),
  CONSTRAINT fk_movimientos_cobro_grupo FOREIGN KEY (grupo_id) REFERENCES grupos_cobro (id),
  CONSTRAINT fk_movimientos_cobro_origen FOREIGN KEY (movimiento_origen_id) REFERENCES movimientos_cobro (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
