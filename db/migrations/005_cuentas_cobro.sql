CREATE TABLE IF NOT EXISTS titulares_cobro (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(120) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_titulares_cobro_nombre (nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cuentas_cobro (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  titular_id BIGINT UNSIGNED NOT NULL,
  tipo ENUM('Yape','Plin','BCP','Interbank') NOT NULL,
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (id),
  UNIQUE KEY uq_cuentas_cobro_titular_tipo (titular_id, tipo),
  CONSTRAINT fk_cuentas_cobro_titular FOREIGN KEY (titular_id) REFERENCES titulares_cobro (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @liquidaciones_movimiento_cuenta = IF(
  EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'movimientos_cobro' AND COLUMN_NAME = 'cuenta_cobro_id'
  ),
  'DO 0',
  'ALTER TABLE movimientos_cobro ADD COLUMN cuenta_cobro_id BIGINT UNSIGNED NULL,
     ADD COLUMN cuenta_titular VARCHAR(120) NULL,
     ADD COLUMN cuenta_banco ENUM(''BCP'',''Interbank'') NULL,
     ADD CONSTRAINT fk_movimientos_cuenta_cobro FOREIGN KEY (cuenta_cobro_id) REFERENCES cuentas_cobro (id)'
);
PREPARE liquidaciones_cuenta FROM @liquidaciones_movimiento_cuenta;
EXECUTE liquidaciones_cuenta;
DEALLOCATE PREPARE liquidaciones_cuenta;

SET @liquidaciones_pedido_cuenta = IF(
  EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pedidos' AND COLUMN_NAME = 'cuenta_cobro_id'
  ),
  'DO 0',
  'ALTER TABLE pedidos ADD COLUMN cuenta_cobro_id BIGINT UNSIGNED NULL,
     ADD COLUMN cuenta_titular VARCHAR(120) NULL,
     ADD COLUMN cuenta_banco ENUM(''BCP'',''Interbank'') NULL,
     ADD CONSTRAINT fk_pedidos_cuenta_cobro FOREIGN KEY (cuenta_cobro_id) REFERENCES cuentas_cobro (id)'
);
PREPARE liquidaciones_cuenta FROM @liquidaciones_pedido_cuenta;
EXECUTE liquidaciones_cuenta;
DEALLOCATE PREPARE liquidaciones_cuenta;
