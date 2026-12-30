import type { RowDataPacket } from "mysql2/promise";
import { enviarBajaPendiente, revisarResultadoBaja } from "@/lib/bajas-comprobantes";
import { getDb } from "@/lib/db";
import { tablasFacturacion } from "@/lib/facturacion-ambiente";
import { backendFacturacion, enviarComprobantePendiente, revisarResultadoEmision } from "@/lib/facturacion";
import type { AmbienteFacturacion } from "@/lib/facturacion-types";

type Pendiente = RowDataPacket & { id: string };
type BajaPendiente = Pendiente & { comprobanteId: string };
const runtime = globalThis as typeof globalThis & { revisionSunat?: boolean };

export async function revisarPendientesSunat(ambiente: AmbienteFacturacion) {
  try {
    backendFacturacion(ambiente);
  } catch {
    return;
  }
  const conexion = await getDb().getConnection();
  const bloqueo = `liquidaciones:sunat:${ambiente}`;
  let nombreBloqueo: string | undefined;
  let destruir = false;
  try {
    const [[fila]] = await conexion.execute<RowDataPacket[]>(
      "SELECT SHA2(CONCAT(DATABASE(),':',?),256) AS nombre", [bloqueo],
    );
    const [[candado]] = await conexion.execute<RowDataPacket[]>("SELECT GET_LOCK(?,0) AS adquirido", [fila.nombre]);
    if (!candado.adquirido) return;
    nombreBloqueo = fila.nombre;
    const { comprobantes } = tablasFacturacion(ambiente);
    const [emisiones] = await conexion.execute<Pendiente[]>(
      `SELECT c.id FROM ${comprobantes} c
       LEFT JOIN notificaciones_sunat_revision r ON r.ambiente=? AND r.tipo='EMISION' AND r.referencia=c.id
       WHERE c.estado IN ('ENVIANDO','POR_VERIFICAR')
         AND (c.estado='POR_VERIFICAR' OR c.envio_iniciado_en <= CURRENT_TIMESTAMP - INTERVAL 2 MINUTE
           OR (c.envio_iniciado_en IS NULL AND c.emision <= UTC_TIMESTAMP() - INTERVAL 302 MINUTE))
         AND (r.proxima_revision IS NULL OR r.proxima_revision <= CURRENT_TIMESTAMP)
       ORDER BY COALESCE(r.proxima_revision,c.emision),c.id LIMIT 4`, [ambiente],
    );
    const [bajas] = await conexion.execute<BajaPendiente[]>(
      `SELECT b.id,b.comprobante_id AS comprobanteId FROM bajas_comprobantes b
       LEFT JOIN notificaciones_sunat_revision r ON r.ambiente=b.ambiente AND r.tipo='BAJA' AND r.referencia=b.id
       WHERE b.ambiente=? AND b.estado IN ('PREPARACION','ENVIANDO','PENDIENTE_CDR','POR_VERIFICAR')
         AND (b.estado IN ('PENDIENTE_CDR','POR_VERIFICAR')
           OR COALESCE(b.envio_iniciado_en,b.creado_en) <= CURRENT_TIMESTAMP - INTERVAL 3 MINUTE)
         AND (r.proxima_revision IS NULL OR r.proxima_revision <= CURRENT_TIMESTAMP)
       ORDER BY COALESCE(r.proxima_revision,b.creado_en),b.id LIMIT 4`, [ambiente],
    );
    const tareas = [
      ...emisiones.map(({ id }) => ({ id, tipo: "EMISION", ejecutar: () => revisarResultadoEmision(id, ambiente) })),
      ...bajas.map(({ id, comprobanteId }) => ({ id, tipo: "BAJA", ejecutar: () => revisarResultadoBaja(comprobanteId, id, ambiente) })),
    ];
    for (const tarea of tareas) {
      await conexion.execute(
        `INSERT INTO notificaciones_sunat_revision (ambiente,tipo,referencia,proxima_revision)
         VALUES (?,?,?,CURRENT_TIMESTAMP + INTERVAL 2 MINUTE)
         ON DUPLICATE KEY UPDATE proxima_revision=CURRENT_TIMESTAMP + INTERVAL 2 MINUTE`,
        [ambiente, tarea.tipo, tarea.id],
      );
    }
    for (let i = 0; i < tareas.length; i += 2) {
      const resultados = await Promise.allSettled(tareas.slice(i, i + 2).map((tarea) => tarea.ejecutar()));
      for (const resultado of resultados) {
        if (resultado.status === "rejected") console.error("Error actualizando un resultado SUNAT.", resultado.reason?.code);
      }
    }
  } finally {
    if (nombreBloqueo) {
      try {
        await conexion.execute("SELECT RELEASE_LOCK(?)", [nombreBloqueo]);
      } catch {
        destruir = true;
        conexion.destroy();
      }
    }
    if (!destruir) conexion.release();
  }
}

export async function procesarColaSunat(ambiente: AmbienteFacturacion) {
  let enviar;
  try {
    enviar = backendFacturacion(ambiente);
  } catch {
    return;
  }
  const [pendientes] = await getDb().execute<Pendiente[]>(
    `SELECT id FROM ${tablasFacturacion(ambiente).comprobantes}
     WHERE estado IN ('PENDIENTE_ENVIO','PENDIENTE') ORDER BY emision,id LIMIT 2`,
  );
  const [bajas] = await getDb().execute<Pendiente[]>(
    `SELECT id FROM bajas_comprobantes WHERE ambiente=? AND estado='PENDIENTE_ENVIO'
     AND (envio_iniciado_en IS NULL OR envio_iniciado_en <= CURRENT_TIMESTAMP - INTERVAL 2 MINUTE)
     ORDER BY creado_en,id LIMIT 2`, [ambiente],
  );
  if (!pendientes.length && !bajas.length) return;
  const disponible = await enviar("/disponibilidad").catch(() => null);
  if (!disponible?.ok) return;

  const resultados = await Promise.allSettled([
    ...pendientes.map(({ id }) => enviarComprobantePendiente(id, ambiente, enviar)),
    ...bajas.map(({ id }) => enviarBajaPendiente(id, ambiente, enviar)),
  ]);
  for (const resultado of resultados) {
    if (resultado.status === "rejected") console.error("Error procesando la cola SUNAT.", resultado.reason?.code);
  }
}

export function iniciarRevisionSunat() {
  if (runtime.revisionSunat || process.env.NEXT_PHASE === "phase-production-build") return;
  runtime.revisionSunat = true;
  function programar(tarea: (ambiente: AmbienteFacturacion) => Promise<void>, intervalo: number) {
    let ejecutando = false;
    async function ciclo() {
      if (ejecutando) return;
      ejecutando = true;
      try {
        for (const ambiente of ["BETA", "PRODUCCION"] as const) {
          await tarea(ambiente);
        }
      } catch (error) {
        const codigo = (error as { code?: string }).code;
        if (codigo !== "ER_NO_SUCH_TABLE" && codigo !== "ER_BAD_FIELD_ERROR") {
          console.error("No se pudo procesar el trabajo de SUNAT.", codigo);
        }
      } finally {
        ejecutando = false;
      }
    }
    setTimeout(() => void ciclo(), 1000).unref();
    setInterval(() => void ciclo(), intervalo).unref();
  }
  programar(procesarColaSunat, 10000);
  programar(revisarPendientesSunat, 30000);
}
