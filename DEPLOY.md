# Despliegue de Liquidaciones Kiments

## Servicios y puertos

| Servicio | Puerto en el VPS | Función |
| --- | --- | --- |
| `liquidacionkiments` | `127.0.0.1:3004` → contenedor `3000` | Next.js (standalone). Nginx recibe el tráfico HTTPS. |
| `mysql-liquidaciones` | **Sin puerto en el host** → `mysql-liquidaciones:3306` | MySQL 8 propio de Liquidaciones. Los datos viven en el volumen `liquidaciones_mysql`. |
| Backend Kiments | `8080` (contenedor existente `textil-pos-backend`) | Autenticación, usuarios y facturación SUNAT. Se consume vía `https://api.kiments.tech`. |
| MySQL de Kiments | `3306` (contenedor existente `mysql-server`) | Solo lectura del catálogo de productos. Se consume vía `host.docker.internal:3306`. |

En el VPS los puertos `3000` (POS), `3001` (ecommerce), `3002` (CRM), `3003` (Nobitex), `3306` (MySQL principal) y `8080` (backend) ya están ocupados. Por eso:

- Liquidaciones publica únicamente `127.0.0.1:3004` (Nginx hace el proxy al dominio HTTPS).
- El MySQL de Liquidaciones **no publica el 3306**; solo es accesible por la red interna `datos`, así que no choca con `mysql-server`.
- No se toca ningún contenedor existente de POS, ecommerce, CRM, backend ni `mysql-server`.

## Configuración en el VPS

1. Sube el código actualizado y entra en la carpeta de Liquidaciones.
2. Crea el `.env` de producción a partir de `.env.example` (no copiar el `.env` local de desarrollo: allí el usuario de BD es `root` y las URLs apuntan a `localhost`).

```bash
cp .env.example .env
chmod 600 .env
```

3. Define como mínimo:

```env
APP_PORT=3004
APP_BIND_ADDRESS=127.0.0.1
BACKEND_URL=https://api.kiments.tech
COOKIE_DOMAIN=

# MySQL propio de Liquidaciones (lo crea el compose)
LIQUIDACIONES_DB_NAME=liquidaciones_kiments
LIQUIDACIONES_DB_USER=liquidaciones
LIQUIDACIONES_DB_PASSWORD=<contraseña fuerte>
LIQUIDACIONES_DB_ROOT_PASSWORD=<otra contraseña fuerte>

# Catálogo: MySQL principal existente en el VPS
KIMENTS_DB_HOST=host.docker.internal
KIMENTS_DB_PORT=3306
KIMENTS_DB_NAME=kiments
KIMENTS_DB_USER=<usuario de solo lectura>
KIMENTS_DB_PASSWORD=<contraseña>
KIMENTS_STORAGE_PUBLIC_URL=https://storage.kiments.com.pe

# Facturación SUNAT de producción
LIQUIDACIONES_FACTURACION_AMBIENTE=PRODUCCION
LIQUIDACIONES_FACTURACION_PRODUCCION_TOKEN=<mismo token que el backend>

# Cloudflare R2 (fotos de clientes)
LIQUIDACIONES_R2_ACCOUNT_ID=...
LIQUIDACIONES_R2_BUCKET=...
LIQUIDACIONES_R2_ACCESS_KEY_ID=...
LIQUIDACIONES_R2_SECRET_ACCESS_KEY=...
```

`LIQUIDACIONES_DB_HOST` y `LIQUIDACIONES_DB_PORT` los fija el compose automáticamente a `mysql-liquidaciones:3306`; no hace falta ponerlos en el `.env` del VPS.

Para el catálogo se recomienda un usuario de solo lectura en el MySQL principal:

```sql
CREATE USER 'liquidaciones_ro'@'%' IDENTIFIED BY '<contraseña>';
GRANT SELECT ON kiments.* TO 'liquidaciones_ro'@'%';
FLUSH PRIVILEGES;
```

Si `mysql-server` no es accesible desde los contenedores por `host.docker.internal`, usa como `KIMENTS_DB_HOST` una IP del host que sea alcanzable desde Docker.

## Base de datos incluida en el compose

El servicio `mysql-liquidaciones` crea automáticamente la base `liquidaciones_kiments` y el usuario `LIQUIDACIONES_DB_USER` la primera vez que se inicia el volumen. Al arrancar, la app ejecuta `scripts/migrate.mjs` y aplica las migraciones de `db/migrations` antes de abrir el puerto; la base queda enlazada por `LIQUIDACIONES_DB_*`.

Si el volumen `liquidaciones_mysql` ya existe, las variables `MYSQL_*` ya no cambian las cuentas de MySQL; conserva las credenciales originales en el `.env`.

## Compilar y validar antes de interrumpir el servicio

```bash
docker compose config --quiet
docker tag liquidacionkiments:latest liquidacionkiments:anterior 2>/dev/null || true
docker compose build liquidacionkiments
```

El build no detiene el contenedor actual. La etiqueta `liquidacionkiments:anterior` permite volver atrás si algo falla.

## Migrar datos de una instalación anterior

Si el contenedor actual `liquidacionkiments` ya guardaba datos en MySQL (por ejemplo en `mysql-server`, base `liquidaciones_kiments`), respalda y restaura antes de arrancar la app nueva. Si la versión anterior era la beta que usaba `localStorage`, la base nueva empieza vacía y puedes saltar este paso.

1. Arranca solo el MySQL nuevo y espera a que esté `healthy`:

```bash
docker compose up -d mysql-liquidaciones
docker compose ps
```

2. Detén el contenedor anterior (sin borrarlo todavía) para tomar el respaldo definitivo:

```bash
docker stop liquidacionkiments
```

3. Respalda la base anterior. Ajusta `ORIGEN_DB` y las credenciales al servidor real:

```bash
umask 077
ORIGEN_DB=liquidaciones_kiments
RESPALDO="liquidaciones-$(date +%Y%m%d-%H%M%S).sql"
docker exec mysql-server sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -u root --single-transaction --no-tablespaces --set-gtid-purged=OFF "$1"' sh "$ORIGEN_DB" > "$RESPALDO"
```

4. Restaura el respaldo en la base nueva:

```bash
docker compose exec -T mysql-liquidaciones sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -u "$MYSQL_USER" "$MYSQL_DATABASE"' < "$RESPALDO"
```

5. Si el contenedor anterior tenía fotos locales en `/app/storage`, cópialas antes de eliminarlo y pásalas al volumen nuevo (el volumen debe existir antes de levantar la app):

```bash
docker cp liquidacionkiments:/app/storage ./storage-anterior 2>/dev/null || true
docker volume create liquidacionkiments_liquidaciones_storage
docker run --rm -v liquidacionkiments_liquidaciones_storage:/dest -v "$PWD/storage-anterior:/src:ro" alpine sh -c 'cp -a /src/. /dest/'
```

Si el contenedor anterior no tenía esa carpeta o las fotos ya están en Cloudflare R2, omite este paso.

6. Libera el nombre `liquidacionkiments` eliminando el contenedor anterior ya respaldado (la imagen anterior queda guardada como `liquidacionkiments:anterior`):

```bash
docker rm liquidacionkiments
```

## Arrancar y comprobar

```bash
docker compose up -d
docker compose ps
docker compose logs --tail=100 liquidacionkiments
curl -fsS http://127.0.0.1:3004/api/health
```

Resultado esperado de salud: `{"ok":true}`. Si la app reinicia o falla, revisa `docker compose logs liquidacionkiments`; los errores de migración o de conexión a MySQL aparecen al inicio.

Comprobaciones útiles:

```bash
# El contenedor de MySQL interno está sano y tiene las tablas
docker compose exec mysql-liquidaciones sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -u "$MYSQL_USER" "$MYSQL_DATABASE" -e "SHOW TABLES;"'

# El catálogo de Kiments responde (requiere sesión; sin sesión debe dar 401, no 500)
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3004/api/kiments/productos

# En el dominio HTTPS
curl -fsS https://liqui.kiments.tech/api/health
```

En el dominio comprueba también: inicio de sesión, recarga del Dashboard, catálogo de Pedidos, chat de Live y lectura de fotos de clientes. El contenedor anterior en el VPS todavía muestra la versión antigua hasta ejecutar estos pasos.

Para actualizar más adelante:

```bash
docker compose build liquidacionkiments
docker compose up -d
```

Conserva los volúmenes `liquidaciones_mysql` y `liquidaciones_storage` al actualizar o detener el proyecto.

Respaldo de la base de Liquidaciones:

```bash
docker compose exec -T mysql-liquidaciones sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysqldump -u "$MYSQL_USER" --single-transaction --no-tablespaces --set-gtid-purged=OFF "$MYSQL_DATABASE"' > "liquidaciones-$(date +%Y%m%d-%H%M%S).sql"
```

## Nginx y chat en vivo

En el bloque HTTPS de `liqui.kiments.tech`, dirige el tráfico al puerto `3004`. La ruta del chat usa Server-Sent Events:

```nginx
location / {
    proxy_pass http://127.0.0.1:3004;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}

location = /api/tiktok-live {
    proxy_pass http://127.0.0.1:3004;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header Connection "";
    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 24h;
}
```

Valida con `sudo nginx -t` antes de recargar Nginx. Si el proxy corre en otro contenedor, conéctalo a la red de servicios de Liquidaciones y usa `http://liquidacionkiments:3000` como upstream.

## SUNAT

**Producción.** Configura `LIQUIDACIONES_FACTURACION_AMBIENTE=PRODUCCION`. Next.js y el backend deben compartir el valor de `LIQUIDACIONES_FACTURACION_PRODUCCION_TOKEN`. En el backend verifica `LIQUIDACIONES_FACTURACION_PRODUCCION_SUCURSAL_ID` y `LIQUIDACIONES_FACTURACION_PRODUCCION_DIR`. El directorio debe ser privado, escribible y persistente. Si `LIQUIDACIONES_FACTURACION_PRODUCCION_URL` está vacía, se usa `BACKEND_URL`. Verifica la conexión con `GET /api/liquidaciones/facturacion-produccion/disponibilidad` usando `X-Liquidaciones-Token`. Esa comprobación no emite documentos. Las series de Liquidaciones B102 y F102 tienen sus propios correlativos.

**BETA.** Usa una instancia de pruebas del backend con su configuración SUNAT BETA. Configura `LIQUIDACIONES_FACTURACION_BETA_URL`, el token compartido `LIQUIDACIONES_FACTURACION_BETA_TOKEN`, la sucursal de pruebas y el directorio persistente de BETA. Mientras ambos ambientes estén configurados, la cola puede dar seguimiento a operaciones pendientes del ambiente correspondiente.
