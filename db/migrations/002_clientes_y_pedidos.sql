CREATE TABLE IF NOT EXISTS clientes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tiktok_id VARCHAR(20) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  nombre VARCHAR(150) NOT NULL,
  creado_en TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_clientes_tiktok_id (tiktok_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pedidos (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  clave_registro CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  comentario_id VARCHAR(41) CHARACTER SET ascii COLLATE ascii_bin NULL,
  cliente_id BIGINT UNSIGNED NULL,
  nombre_cliente VARCHAR(150) NULL,
  codigo CHAR(4) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  live VARCHAR(24) NULL,
  conjunto VARCHAR(200) NOT NULL,
  tipo VARCHAR(80) NULL,
  color VARCHAR(80) NULL,
  talla VARCHAR(40) NULL,
  total DECIMAL(10,2) NOT NULL,
  regalo BOOLEAN NOT NULL DEFAULT FALSE,
  estado ENUM('Pendiente','Pagado','Anulado') NOT NULL DEFAULT 'Pendiente',
  metodo_pago ENUM('Yape','Plin','Transferencia') NULL,
  codigo_operacion VARCHAR(100) NULL,
  fecha_operacion DATE NULL,
  creado_en TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  creado_por INT UNSIGNED NOT NULL,
  cerrado_en TIMESTAMP(3) NULL,
  cerrado_por INT UNSIGNED NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pedidos_clave_registro (clave_registro),
  UNIQUE KEY uq_pedidos_comentario (comentario_id),
  KEY idx_pedidos_cliente (cliente_id),
  CONSTRAINT fk_pedidos_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
