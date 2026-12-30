CREATE TABLE IF NOT EXISTS notificaciones_sunat (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  ambiente ENUM('BETA','PRODUCCION') NOT NULL,
  tipo ENUM('EMISION','BAJA') NOT NULL,
  referencia CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  comprobante_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  operador INT UNSIGNED NOT NULL,
  estado ENUM('ACEPTADO','OBSERVADO','RECHAZADO') NOT NULL,
  serie VARCHAR(8) NOT NULL,
  correlativo INT UNSIGNED NOT NULL,
  mensaje VARCHAR(500) NULL,
  creado_en TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_aviso_sunat (ambiente, tipo, referencia, estado),
  KEY idx_avisos_ambiente (ambiente, id),
  KEY idx_avisos_operador (ambiente, operador, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS notificaciones_sunat_leidas (
  aviso_id BIGINT UNSIGNED NOT NULL,
  usuario_id INT UNSIGNED NOT NULL,
  leido_en TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (aviso_id, usuario_id),
  FOREIGN KEY (aviso_id) REFERENCES notificaciones_sunat(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS notificaciones_sunat_revision (
  ambiente ENUM('BETA','PRODUCCION') NOT NULL,
  tipo ENUM('EMISION','BAJA') NOT NULL,
  referencia CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  proxima_revision TIMESTAMP NOT NULL,
  PRIMARY KEY (ambiente, tipo, referencia)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
