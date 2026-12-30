import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { getDb } from "@/lib/db";
import { ambienteFacturacion, tablasFacturacion } from "@/lib/facturacion-ambiente";
import type { AmbienteFacturacion } from "@/lib/facturacion-types";
import type { AvisoSunat, AvisosSunat, EstadoAvisoSunat } from "@/lib/notificaciones-sunat-types";

export function esResultadoFinalSunat(estado: unknown): estado is EstadoAvisoSunat {
  return estado === "ACEPTADO" || estado === "OBSERVADO" || estado === "RECHAZADO";
}

export async function registrarAvisoSunat(
  conexion: PoolConnection, ambiente: AmbienteFacturacion, tipo: AvisoSunat["tipo"],
  referencia: string, estado: EstadoAvisoSunat, mensaje: string | null,
) {
  const { comprobantes } = tablasFacturacion(ambiente);
  const campos = tipo === "EMISION" ? "c.id,c.id,c.creado_por" : "b.id,c.id,b.operador";
  const origen = tipo === "EMISION"
    ? `FROM ${comprobantes} c WHERE c.id=?`
    : `FROM ${comprobantes} c
       JOIN bajas_comprobantes b ON b.comprobante_id=c.id WHERE b.id=? AND b.ambiente=?`;
  // La misma transacción confirma el resultado y deja el aviso disponible.
  await conexion.execute(
    `INSERT INTO notificaciones_sunat (ambiente,tipo,estado,mensaje,serie,correlativo,referencia,comprobante_id,operador)
     SELECT ?,?,?,?,c.serie,c.correlativo,${campos} ${origen}
     ON DUPLICATE KEY UPDATE id=notificaciones_sunat.id`,
    [ambiente, tipo, estado, mensaje, referencia, ...(tipo === "BAJA" ? [ambiente] : [])],
  );
  await conexion.execute(
    "DELETE FROM notificaciones_sunat_revision WHERE ambiente=? AND tipo=? AND referencia=?",
    [ambiente, tipo, referencia],
  );
}

export async function listarAvisosSunat(usuario: number, admin: boolean): Promise<AvisosSunat> {
  const filtro = "n.ambiente=? AND (? OR n.operador=?)";
  const origen = `FROM notificaciones_sunat n LEFT JOIN notificaciones_sunat_leidas l
    ON l.aviso_id=n.id AND l.usuario_id=? WHERE ${filtro}`;
  const params = [usuario, ambienteFacturacion(), admin, usuario];
  const [[{ total }]] = await getDb().execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total ${origen} AND l.aviso_id IS NULL`, params,
  );
  const [filas] = await getDb().execute<(RowDataPacket & AvisoSunat)[]>(
    `SELECT CAST(n.id AS CHAR) AS id,n.tipo,n.comprobante_id AS comprobanteId,n.estado,
       CONCAT(n.serie,'-',LPAD(n.correlativo,8,'0')) AS numero,n.mensaje,n.creado_en AS creadoEn,
       l.aviso_id IS NOT NULL AS leido
     ${origen} ORDER BY l.aviso_id IS NOT NULL,n.id DESC LIMIT 30`, params,
  );
  return { avisos: filas.map((fila) => ({ ...fila, leido: Boolean(fila.leido) })), sinLeer: Number(total) };
}

export async function marcarAvisoSunatLeido(id: string, usuario: number, admin: boolean) {
  await getDb().execute(
    `INSERT INTO notificaciones_sunat_leidas (aviso_id,usuario_id)
     SELECT id,? FROM notificaciones_sunat WHERE id=CAST(? AS UNSIGNED) AND ambiente=? AND (? OR operador=?)
     ON DUPLICATE KEY UPDATE leido_en=notificaciones_sunat_leidas.leido_en`,
    [usuario, id, ambienteFacturacion(), admin, usuario],
  );
}
