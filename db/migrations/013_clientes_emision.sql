ALTER TABLE clientes
  MODIFY tiktok_id VARCHAR(20) CHARACTER SET ascii COLLATE ascii_bin NULL,
  MODIFY nombre VARCHAR(200) NOT NULL;
SET @columna_cliente = IF(
  EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()
    AND TABLE_NAME='clientes' AND COLUMN_NAME='telefono'),
  'DO 0', 'ALTER TABLE clientes ADD COLUMN telefono VARCHAR(20) NULL');
PREPARE columna_cliente FROM @columna_cliente;
EXECUTE columna_cliente;
DEALLOCATE PREPARE columna_cliente;
SET @columna_cliente = IF(
  EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()
    AND TABLE_NAME='clientes' AND COLUMN_NAME='correo'),
  'DO 0', 'ALTER TABLE clientes ADD COLUMN correo VARCHAR(254) NULL');
PREPARE columna_cliente FROM @columna_cliente;
EXECUTE columna_cliente;
DEALLOCATE PREPARE columna_cliente;
ALTER TABLE cliente_facturacion
  MODIFY documento ENUM('DNI','RUC','CE','SIN_DOC') NOT NULL,
  MODIFY numero VARCHAR(20) NOT NULL;
ALTER TABLE comprobantes_beta MODIFY cliente_id BIGINT UNSIGNED NULL;
ALTER TABLE comprobantes_produccion MODIFY cliente_id BIGINT UNSIGNED NULL;

CREATE TABLE IF NOT EXISTS cliente_codigos (
  cliente_id BIGINT UNSIGNED NOT NULL,
  codigo CHAR(4) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  PRIMARY KEY (cliente_id,codigo),
  KEY idx_cliente_codigos_codigo (codigo,cliente_id),
  FOREIGN KEY (cliente_id) REFERENCES clientes(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO cliente_codigos (cliente_id,codigo)
SELECT DISTINCT cliente_id,codigo FROM pedidos WHERE cliente_id IS NOT NULL
ON DUPLICATE KEY UPDATE codigo=cliente_codigos.codigo;
