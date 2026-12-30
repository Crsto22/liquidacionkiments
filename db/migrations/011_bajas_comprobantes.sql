CREATE TABLE IF NOT EXISTS bajas_comprobantes (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  ambiente ENUM('BETA','PRODUCCION') NOT NULL,
  comprobante_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  motivo VARCHAR(255) NOT NULL,
  operador INT UNSIGNED NOT NULL,
  estado VARCHAR(24) NOT NULL,
  lote VARCHAR(40) NULL,
  ticket VARCHAR(120) NULL,
  mensaje VARCHAR(500) NULL,
  xml MEDIUMBLOB NULL,
  cdr MEDIUMBLOB NULL,
  creado_en TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_bajas_comprobante (ambiente, comprobante_id, creado_en)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
