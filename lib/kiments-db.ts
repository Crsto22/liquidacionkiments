import mysql, { type Pool } from "mysql2/promise";

const globalParaKimentsDb = globalThis as typeof globalThis & {
  __kimentsDbPool?: Pool;
};

export function getKimentsDb(): Pool {
  if (globalParaKimentsDb.__kimentsDbPool) {
    return globalParaKimentsDb.__kimentsDbPool;
  }

  const host = process.env.KIMENTS_DB_HOST?.trim() || "localhost";
  const port = Number(process.env.KIMENTS_DB_PORT?.trim() || 3306);
  const user = process.env.KIMENTS_DB_USER?.trim();
  const password = process.env.KIMENTS_DB_PASSWORD ?? "";
  const database = process.env.KIMENTS_DB_NAME?.trim() || "kiments";

  if (!user) {
    throw new Error("Base de datos de Kiments no configurada");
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

  globalParaKimentsDb.__kimentsDbPool = pool;
  return pool;
}
