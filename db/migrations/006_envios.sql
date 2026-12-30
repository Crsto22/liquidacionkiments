CREATE TABLE IF NOT EXISTS envios (
  pedido_id BIGINT UNSIGNED NOT NULL,
  fecha_envio DATE NULL,
  nota TEXT NULL,
  estado ENUM('Por programar','Programado','En camino','Entregado') NOT NULL,
  actualizado_en TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (pedido_id),
  CONSTRAINT fk_envios_pedido FOREIGN KEY (pedido_id) REFERENCES pedidos (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
