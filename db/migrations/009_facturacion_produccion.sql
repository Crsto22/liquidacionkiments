CREATE TABLE IF NOT EXISTS series_facturacion_produccion (
  tipo ENUM('BOLETA','FACTURA') PRIMARY KEY,
  serie CHAR(4) NOT NULL UNIQUE,
  ultimo INT UNSIGNED NOT NULL DEFAULT 0,
  activa BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO series_facturacion_produccion (tipo,serie) VALUES ('BOLETA','B102'),('FACTURA','F102')
ON DUPLICATE KEY UPDATE serie=series_facturacion_produccion.serie;

CREATE TABLE IF NOT EXISTS comprobantes_produccion (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  cliente_id BIGINT UNSIGNED NOT NULL,
  tipo ENUM('BOLETA','FACTURA') NOT NULL,
  serie CHAR(4) NOT NULL,
  correlativo INT UNSIGNED NOT NULL,
  estado VARCHAR(32) NOT NULL,
  mensaje VARCHAR(500) NULL,
  total DECIMAL(14,2) NOT NULL,
  emision DATETIME NOT NULL,
  solicitud JSON NOT NULL,
  creado_por INT UNSIGNED NOT NULL,
  xml MEDIUMBLOB NULL,
  cdr MEDIUMBLOB NULL,
  pdf MEDIUMBLOB NULL,
  UNIQUE KEY uq_comprobante_produccion_numero (serie,correlativo),
  FOREIGN KEY (cliente_id) REFERENCES clientes(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS comprobante_produccion_pedidos (
  pedido_id BIGINT UNSIGNED PRIMARY KEY,
  comprobante_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  FOREIGN KEY (pedido_id) REFERENCES pedidos(id),
  FOREIGN KEY (comprobante_id) REFERENCES comprobantes_produccion(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
