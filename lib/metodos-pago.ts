import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";
import { getDb } from "@/lib/db";
import { ErrorPedido, esId, texto } from "@/lib/datos-pedido";
import type { MetodoCobro } from "@/lib/cuentas-cobro-types";

export async function listarMetodosPago(soloActivos = false): Promise<MetodoCobro[]> {
  const [filas] = await getDb().query<(RowDataPacket & MetodoCobro)[]>(
    `SELECT CAST(id AS CHAR) AS id,nombre,activo,requiere_banco AS requiereBanco
     FROM metodos_pago ${soloActivos ? "WHERE activo=1" : ""} ORDER BY nombre`,
  );
  return filas.map((fila) => ({ ...fila, activo: Boolean(fila.activo), requiereBanco: Boolean(fila.requiereBanco) }));
}

export async function guardarMetodoPago(body: Record<string, unknown> | null, editar: boolean) {
  const nombre = texto(body?.nombre, 80, "Método").replace(/\s+/g, " ");
  if (!nombre) throw new ErrorPedido("Ingresa el nombre del método.");
  try {
    if (editar) {
      if (!esId(body?.id) || typeof body.activo !== "boolean") throw new ErrorPedido("Selecciona un método válido.");
      const [r] = await getDb().execute<ResultSetHeader>("UPDATE metodos_pago SET nombre=?,activo=? WHERE id=?",
        [nombre, body.activo, body.id]);
      if (!r.affectedRows) throw new ErrorPedido("No se encontró el método.", 404);
    } else {
      await getDb().execute("INSERT INTO metodos_pago (nombre) VALUES (?)", [nombre]);
    }
  } catch (error) {
    if ((error as { code?: string }).code === "ER_DUP_ENTRY") throw new ErrorPedido("Ya existe un método con ese nombre.", 409);
    throw error;
  }
  return listarMetodosPago();
}
