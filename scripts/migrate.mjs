import { readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");

try {
  process.loadEnvFile(resolve(raiz, ".env"));
} catch {
  // Si no hay .env, se usan las variables del entorno.
}

const host = process.env.LIQUIDACIONES_DB_HOST?.trim() || "localhost";
const port = Number(process.env.LIQUIDACIONES_DB_PORT?.trim() || 3306);
const user = process.env.LIQUIDACIONES_DB_USER?.trim();
const password = process.env.LIQUIDACIONES_DB_PASSWORD ?? "";
const database = (
  process.env.LIQUIDACIONES_DB_NAME?.trim() || "liquidaciones_kiments"
);

if (!user) {
  console.error("Falta LIQUIDACIONES_DB_USER en .env");
  process.exit(1);
}

if (!/^[a-zA-Z0-9_]+$/.test(database)) {
  console.error("LIQUIDACIONES_DB_NAME solo permite letras, números y guion bajo");
  process.exit(1);
}

const carpetaMigraciones = resolve(raiz, "db", "migrations");
const archivos = readdirSync(carpetaMigraciones)
  .filter((nombre) => nombre.endsWith(".sql"))
  .sort();

const conexion = await mysql.createConnection({
  host,
  port,
  user,
  password,
  multipleStatements: true,
  charset: "utf8mb4",
});

const nombreBloqueo = "liquidaciones:migraciones:" + database.slice(0, 37);
let bloqueoAdquirido = false;

try {
  const [[bloqueo]] = await conexion.execute("SELECT GET_LOCK(?, 60) AS adquirido", [nombreBloqueo]);
  if (bloqueo.adquirido !== 1) throw new Error("No se pudo bloquear la ejecución de migraciones.");
  bloqueoAdquirido = true;

  await conexion.query(
    `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );
  await conexion.query(`USE \`${database}\``);
  await conexion.query(`CREATE TABLE IF NOT EXISTS liquidaciones_migraciones (
    archivo VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    aplicado_en TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
  ) ENGINE=InnoDB`);
  const [registradas] = await conexion.query("SELECT archivo FROM liquidaciones_migraciones");
  const aplicadas = new Set(registradas.map(({ archivo }) => archivo));

  for (const archivo of archivos) {
    if (aplicadas.has(archivo)) continue;
    const sql = readFileSync(resolve(carpetaMigraciones, archivo), "utf8");
    await conexion.query(sql);
    await conexion.execute("INSERT INTO liquidaciones_migraciones (archivo) VALUES (?)", [archivo]);
    console.log(`Aplicada: ${archivo}`);
  }

  console.log(`Base de datos lista: ${database}`);
} finally {
  try {
    if (bloqueoAdquirido) await conexion.execute("SELECT RELEASE_LOCK(?)", [nombreBloqueo]);
  } finally {
    await conexion.end();
  }
}
