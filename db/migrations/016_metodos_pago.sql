CREATE TABLE IF NOT EXISTS metodos_pago (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL,
  requiere_banco BOOLEAN NOT NULL DEFAULT FALSE,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  clave_inicial VARCHAR(20) NULL UNIQUE,
  UNIQUE KEY uq_metodos_pago_nombre (nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO metodos_pago (clave_inicial,nombre,requiere_banco)
VALUES ('Yape','Yape',0),('Plin','Plin',0),('Transferencia','Transferencia',1)
ON DUPLICATE KEY UPDATE clave_inicial=metodos_pago.clave_inicial;

SET @metodos_columnas = IF(
  EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()
    AND TABLE_NAME='cuentas_cobro' AND COLUMN_NAME='metodo_id'),
  'DO 0',
  'ALTER TABLE cuentas_cobro ADD COLUMN metodo_id BIGINT UNSIGNED NULL,
     ADD COLUMN banco VARCHAR(80) NOT NULL DEFAULT '''',
     ADD CONSTRAINT fk_cuentas_metodo FOREIGN KEY (metodo_id) REFERENCES metodos_pago(id),
     ADD UNIQUE KEY uq_cuentas_titular_metodo_banco (titular_id,metodo_id,banco)');
PREPARE metodos_columnas FROM @metodos_columnas;
EXECUTE metodos_columnas;
DEALLOCATE PREPARE metodos_columnas;

UPDATE cuentas_cobro c JOIN metodos_pago m ON m.clave_inicial =
  CASE WHEN c.tipo IN ('BCP','Interbank') THEN 'Transferencia' ELSE c.tipo END
SET c.metodo_id=m.id,c.banco=CASE WHEN m.requiere_banco THEN c.tipo ELSE '' END
WHERE c.metodo_id IS NULL;

ALTER TABLE cuentas_cobro MODIFY metodo_id BIGINT UNSIGNED NOT NULL,
  MODIFY tipo ENUM('Yape','Plin','BCP','Interbank') NULL;
ALTER TABLE pedidos MODIFY metodo_pago VARCHAR(80) NULL, MODIFY cuenta_banco VARCHAR(80) NULL;
ALTER TABLE movimientos_cobro MODIFY metodo_pago VARCHAR(80) NULL, MODIFY cuenta_banco VARCHAR(80) NULL;
