import type { PoolConnection } from "mysql2/promise";
import { getDb } from "@/lib/db";

export async function transaccionPedidos<T>(
  ejecutar: (conexion: PoolConnection) => Promise<T>,
  lectura = false,
): Promise<T> {
  for (let intento = 1; ; intento++) {
    const conexion = await getDb().getConnection();
    try {
      await conexion.query(lectura
        ? "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY"
        : "SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
      await conexion.beginTransaction();
      const resultado = await ejecutar(conexion);
      await conexion.commit();
      return resultado;
    } catch (error) {
      await conexion.rollback();
      const codigo = (error as { code?: string }).code;
      if (intento === 3 || (codigo !== "ER_LOCK_DEADLOCK" && codigo !== "ER_LOCK_WAIT_TIMEOUT")) {
        throw error;
      }
    } finally {
      conexion.release();
    }
  }
}
