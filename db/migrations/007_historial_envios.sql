CREATE TABLE IF NOT EXISTS historial_envios (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  pedido_id BIGINT UNSIGNED NOT NULL,
  accion ENUM('Programado','Reprogramado','Programación retirada') NOT NULL,
  fecha_anterior DATE NULL,
  fecha_nueva DATE NULL,
  usuario_id INT UNSIGNED NOT NULL,
  usuario_nombre VARCHAR(255) NOT NULL,
  registrado_en TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_historial_envios_pedido_accion (pedido_id, accion),
  CONSTRAINT fk_historial_envios_envio FOREIGN KEY (pedido_id) REFERENCES envios (pedido_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
