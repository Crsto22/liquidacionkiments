CREATE TABLE IF NOT EXISTS live_tiktok_usuarios (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  usuario_tiktok VARCHAR(50) NOT NULL,
  creado_en TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  ultimo_uso_en TIMESTAMP(3) NULL DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_live_tiktok_usuario (usuario_tiktok)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
