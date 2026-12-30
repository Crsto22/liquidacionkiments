import mysql, { type Pool } from "mysql2/promise";

const globalParaDb = globalThis as typeof globalThis & {
  __liquidacionesDbPool?: Pool;
};

export function getDb(): Pool {
  if (globalParaDb.__liquidacionesDbPool) {
    return globalParaDb.__liquidacionesDbPool;
  }

  const host = process.env.LIQUIDACIONES_DB_HOST?.trim() || "localhost";
  const port = Number(process.env.LIQUIDACIONES_DB_PORT?.trim() || 3306);
  const user = process.env.LIQUIDACIONES_DB_USER?.trim();
  const password = process.env.LIQUIDACIONES_DB_PASSWORD ?? "";
  const database =
    process.env.LIQUIDACIONES_DB_NAME?.trim() || "liquidaciones_kiments";

  if (!user) {
    throw new Error("Base de datos de Liquidaciones no configurada");
  }

  const pool = mysql.createPool({
    host,
    port,
    user,
    password,
    database,
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0,
    charset: "utf8mb4",
    timezone: "Z",
  });

  globalParaDb.__liquidacionesDbPool = pool;
  return pool;
}
