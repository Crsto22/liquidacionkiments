import { randomUUID } from "node:crypto";
import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { buscarGrupoCobro, sincronizarCobro } from "@/lib/cobros";
import { ErrorPedido, esId, texto } from "@/lib/datos-pedido";
import { getDb } from "@/lib/db";
import { ambienteFacturacion, tablasFacturacion } from "@/lib/facturacion-ambiente";
import { backendFacturacion, esComprobanteId, obtenerComprobante } from "@/lib/facturacion";
import { numeroComprobante, type BajaComprobante, type TipoBajaComprobante, type VistaBajaComprobante } from "@/lib/facturacion-types";
import { esResultadoFinalSunat, registrarAvisoSunat } from "@/lib/notificaciones-sunat";
import { transaccionPedidos } from "@/lib/transaccion-pedidos";

type BajaFila = RowDataPacket & BajaComprobante;
const terminales = ["ACEPTADO", "OBSERVADO", "RECHAZADO", "NO_ELEGIBLE"];
const consulta = `SELECT id,motivo,tipo_baja AS tipoBaja,estado,lote,ticket,mensaje,UNIX_TIMESTAMP(creado_en) AS fechaEpoch,xml IS NOT NULL AS tieneXml,
  cdr IS NOT NULL AS tieneCdr FROM bajas_comprobantes WHERE ambiente=? AND comprobante_id=?`;

export function puedeSolicitarBaja(rol: string | undefined) {
  return ["ADMINISTRADOR", "SISTEMA", "VENTAS", "VENTAS_ALMACEN"].includes(rol?.trim().toUpperCase() ?? "");
}

export async function listarBajas(comprobanteId: string): Promise<BajaComprobante[]> {
  const [filas] = await getDb().execute<BajaFila[]>(
    `${consulta} ORDER BY creado_en DESC,id DESC`, [ambienteFacturacion(), comprobanteId],
  );
  return filas.map(({ fechaEpoch, ...fila }) => ({
    ...fila, creadoEn: new Date(Number(fechaEpoch) * 1000).toISOString(),
    tieneXml: Boolean(fila.tieneXml), tieneCdr: Boolean(fila.tieneCdr),
  }));
}

export async function archivoBaja(comprobanteId: string, id: string, tipo: "xml" | "cdr") {
  const [filas] = await getDb().execute<RowDataPacket[]>(
    `SELECT lote,${tipo} AS archivo FROM bajas_comprobantes WHERE ambiente=? AND comprobante_id=? AND id=?`,
    [ambienteFacturacion(), comprobanteId, id],
  );
  return filas[0];
}

export async function vistaBaja(comprobanteId: string, autorizado: boolean): Promise<VistaBajaComprobante> {
  const [comprobante, bajas] = await Promise.all([obtenerComprobante(comprobanteId), listarBajas(comprobanteId)]);
  const elegible = ["ACEPTADO", "OBSERVADO"].includes(comprobante.estado) &&
    comprobante.archivos.xml && comprobante.archivos.cdr;
  const impedimento = !autorizado ? "No tienes permiso para tramitar bajas."
    : bajas.some((baja) => !terminales.includes(baja.estado)) ? "Ya hay una baja en curso para este comprobante."
    : !elegible ? "La baja requiere un comprobante aceptado con XML y CDR disponibles."
    : null;
  return {
    ambiente: ambienteFacturacion(),
    numero: numeroComprobante(comprobante.serie, comprobante.correlativo),
    pedidos: comprobante.lineas.map(({ pedidoId, codigo, descripcion }) => ({ pedidoId, codigo, descripcion })),
    impedimento,
  };
}

export async function encolarBaja(
  comprobanteId: string, motivoEntrada: unknown, operador: number,
  tipoEntrada: unknown, pedidosConfirmados: unknown,
) {
  if (!Number.isSafeInteger(operador) || operador <= 0) throw new ErrorPedido("No se pudo identificar al operador.", 403);
  const ambiente = ambienteFacturacion();
  if (tipoEntrada !== "CANCELACION" && tipoEntrada !== "CORRECCION") throw new ErrorPedido("Selecciona el motivo de la baja.");
  const tipo: TipoBajaComprobante = tipoEntrada;
  const motivo = texto(motivoEntrada, 255, "Motivo");
  if (motivo.length < 5) throw new ErrorPedido("El motivo debe tener entre 5 y 255 caracteres.");
  await transaccionPedidos(async (conexion) => {
    const [[comprobante]] = await conexion.execute<RowDataPacket[]>(
      `SELECT estado, OCTET_LENGTH(xml) AS longitudXml, OCTET_LENGTH(cdr) AS longitudCdr
       FROM ${tablasFacturacion(ambiente).comprobantes} WHERE id=? FOR UPDATE`, [comprobanteId],
    );
    if (!comprobante) throw new ErrorPedido("No se encontró el comprobante.", 404);
    const [anteriores] = await conexion.execute<BajaFila[]>(
      `${consulta} ORDER BY creado_en DESC,id DESC`, [ambiente, comprobanteId],
    );
    const pendiente = anteriores.find((item) => !terminales.includes(item.estado));
    if (pendiente) {
      if (pendiente.motivo !== motivo || pendiente.tipoBaja !== tipo) throw new ErrorPedido("Ya hay una baja en curso para este comprobante.", 409);
      return;
    }
    if (!["ACEPTADO", "OBSERVADO"].includes(comprobante.estado) || !comprobante.longitudXml || !comprobante.longitudCdr) {
      throw new ErrorPedido("La baja requiere un comprobante aceptado con XML y CDR disponibles.", 409);
    }
    let pedidos: string[] | null = null;
    if (tipo === "CANCELACION") {
      const [vinculos] = await conexion.execute<RowDataPacket[]>(
        `SELECT CAST(p.id AS CHAR) AS id
         FROM ${tablasFacturacion(ambiente).pedidos} v JOIN pedidos p ON p.id=v.pedido_id
         WHERE v.comprobante_id=? ORDER BY p.id FOR UPDATE`, [comprobanteId],
      );
      pedidos = vinculos.map(({ id }) => String(id));
      if (!pedidos.length || !Array.isArray(pedidosConfirmados) || !pedidosConfirmados.every(esId) ||
        pedidos.length !== pedidosConfirmados.length ||
        pedidos.some((id) => !pedidosConfirmados.includes(id))) {
        throw new ErrorPedido("Los pedidos vinculados cambiaron. Abre nuevamente la confirmación.", 409);
      }
      if (ambiente === "BETA") {
        const [produccion] = await conexion.execute<RowDataPacket[]>(
          `SELECT 1 FROM comprobante_produccion_pedidos v
           JOIN comprobantes_produccion c ON c.id=v.comprobante_id
           WHERE v.pedido_id IN (${pedidos.map(() => "?").join(",")}) AND c.estado <> 'DADO_DE_BAJA' LIMIT 1`, pedidos,
        );
        if (produccion.length) throw new ErrorPedido("La baja BETA no puede anular pedidos con un comprobante de producción vigente.", 409);
      }
    }
    const id = randomUUID();
    await conexion.execute(
      `INSERT INTO bajas_comprobantes (id,ambiente,comprobante_id,motivo,operador,estado,tipo_baja,pedidos_cancelacion)
       VALUES (?,?,?,?,?,'PENDIENTE_ENVIO',?,?)`,
      [id, ambiente, comprobanteId, motivo, operador, tipo, pedidos && JSON.stringify(pedidos)],
    );
  });
  return { bajas: await listarBajas(comprobanteId), comprobante: await obtenerComprobante(comprobanteId) };
}

async function anularPedidosDeBaja(conexion: PoolConnection, bajaId: string) {
  const [[baja]] = await conexion.execute<RowDataPacket[]>(
    "SELECT operador,tipo_baja,pedidos_cancelacion FROM bajas_comprobantes WHERE id=?", [bajaId],
  );
  if (baja.tipo_baja !== "CANCELACION") return;
  const ids: unknown = typeof baja.pedidos_cancelacion === "string"
    ? JSON.parse(baja.pedidos_cancelacion) : baja.pedidos_cancelacion;
  if (!Array.isArray(ids) || !ids.length || !ids.every(esId)) throw new Error("Pedidos de la baja inválidos.");
  const marcas = ids.map(() => "?").join(",");
  const [filas] = await conexion.execute<RowDataPacket[]>(
    `SELECT DISTINCT CAST(grupo_cobro_id AS CHAR) AS grupoId FROM pedidos
     WHERE id IN (${marcas}) AND grupo_cobro_id IS NOT NULL ORDER BY grupoId`, ids,
  );
  const grupos = [];
  for (const { grupoId } of filas) grupos.push(await buscarGrupoCobro(conexion, grupoId, true));
  await conexion.execute(
    `UPDATE pedidos SET estado='Anulado',cerrado_por=?,cerrado_en=CURRENT_TIMESTAMP(3)
     WHERE id IN (${marcas}) AND estado <> 'Anulado'`, [baja.operador, ...ids],
  );
  for (const grupo of grupos) await sincronizarCobro(conexion, grupo, baja.operador);
}

export async function consultarBajaRegistrada(comprobanteId: string, id: unknown) {
  if (typeof id !== "string" || !esComprobanteId(id)) throw new ErrorPedido("La solicitud de baja no es válida.");
  const baja = (await listarBajas(comprobanteId)).find((item) => item.id === id);
  if (!baja) throw new ErrorPedido("No se encontró la solicitud de baja.", 404);
  if (!terminales.includes(baja.estado) && baja.estado !== "PENDIENTE_ENVIO") {
    await revisarResultadoBaja(comprobanteId, id);
  }
  return { bajas: await listarBajas(comprobanteId), comprobante: await obtenerComprobante(comprobanteId) };
}

export async function enviarBajaPendiente(
  id: string, ambiente: ReturnType<typeof ambienteFacturacion>, enviar: ReturnType<typeof backendFacturacion>,
) {
  const [[baja]] = await getDb().execute<RowDataPacket[]>(
    `SELECT b.comprobante_id,b.motivo,c.solicitud,c.xml,c.cdr
     FROM bajas_comprobantes b JOIN ${tablasFacturacion(ambiente).comprobantes} c ON c.id=b.comprobante_id
     WHERE b.id=? AND b.ambiente=? AND b.estado='PENDIENTE_ENVIO'`, [id, ambiente],
  );
  if (!baja) return;
  const solicitud = typeof baja.solicitud === "string" ? JSON.parse(baja.solicitud) : baja.solicitud;
  const payload = JSON.stringify({
    id, motivo: baja.motivo, solicitud, xml: baja.xml?.toString("base64"), cdr: baja.cdr?.toString("base64"),
  });
  const [reclamo] = await getDb().execute<ResultSetHeader>(
    `UPDATE bajas_comprobantes SET estado='ENVIANDO', mensaje=NULL, envio_iniciado_en=CURRENT_TIMESTAMP(3)
     WHERE id=? AND ambiente=? AND estado='PENDIENTE_ENVIO'
       AND (envio_iniciado_en IS NULL OR envio_iniciado_en <= CURRENT_TIMESTAMP - INTERVAL 2 MINUTE)`, [id, ambiente],
  );
  if (!reclamo.affectedRows) return;
  const respuesta = await enviar("/baja", payload).catch(() => null);
  await aplicarResultadoBaja(baja.comprobante_id, id, respuesta, ambiente, false);
}

export async function revisarResultadoBaja(comprobanteId: string, bajaId: string, ambiente = ambienteFacturacion()) {
  await getDb().execute(
    `UPDATE bajas_comprobantes SET estado='POR_VERIFICAR', mensaje='Se consultará el resultado de la misma solicitud.'
     WHERE id=? AND ambiente=? AND comprobante_id=? AND estado IN ('ENVIANDO','PREPARACION')
       AND COALESCE(envio_iniciado_en,creado_en) <= CURRENT_TIMESTAMP - INTERVAL 3 MINUTE`,
    [bajaId, ambiente, comprobanteId],
  );
  const [[baja]] = await getDb().execute<RowDataPacket[]>(
    `SELECT id FROM bajas_comprobantes WHERE id=? AND ambiente=? AND comprobante_id=?
     AND estado IN ('PENDIENTE_CDR','POR_VERIFICAR')`, [bajaId, ambiente, comprobanteId],
  );
  if (!baja) return;
  const respuesta = await backendFacturacion(ambiente)(`/baja/${bajaId}`).catch(() => null);
  await aplicarResultadoBaja(comprobanteId, bajaId, respuesta, ambiente, true);
}

async function aplicarResultadoBaja(
  comprobanteId: string, bajaId: string, respuesta: Response | null,
  ambiente: ReturnType<typeof ambienteFacturacion>, soloConsulta: boolean,
) {
  const resultado = respuesta?.ok ? await respuesta.json().catch(() => null) : null;
  const conocido = resultado && ["PREPARACION", "ENVIANDO", "PENDIENTE_CDR", "POR_VERIFICAR",
    "ACEPTADO", "OBSERVADO", "RECHAZADO"].includes(resultado.estado);
  const noElegible = respuesta?.status === 422;
  const xml = typeof resultado?.xml === "string" ? Buffer.from(resultado.xml, "base64") : null;
  const cdr = typeof resultado?.cdr === "string" ? Buffer.from(resultado.cdr, "base64") : null;
  const confirmada = esResultadoFinalSunat(resultado?.estado);
  if (soloConsulta && (!conocido || (confirmada && !cdr?.length))) return;
  // PREPARACION en el backend confirma que el lote aún no se envió.
  const estado = conocido && (!confirmada || cdr?.length)
    ? resultado.estado === "PREPARACION" ? "PENDIENTE_ENVIO" : resultado.estado === "ENVIANDO" ? "POR_VERIFICAR" : String(resultado.estado)
    : noElegible ? "NO_ELEGIBLE" : "POR_VERIFICAR";
  const mensaje = typeof resultado?.mensaje === "string" ? resultado.mensaje.slice(0, 500)
    : noElegible ? "El comprobante no cumple las condiciones de baja. Revisa el plazo y el CDR original."
    : estado === "PENDIENTE_ENVIO" ? "La preparación quedó pendiente. Se intentará de nuevo desde la cola."
    : estado === "POR_VERIFICAR" ? "Se consultará el resultado de la misma solicitud." : null;
  await transaccionPedidos(async (conexion) => {
    await conexion.execute(`SELECT id FROM ${tablasFacturacion(ambiente).comprobantes} WHERE id=? FOR UPDATE`, [comprobanteId]);
    const [actualizadas] = await conexion.execute<ResultSetHeader>(
      `UPDATE bajas_comprobantes SET estado=?,lote=COALESCE(?,lote),ticket=COALESCE(?,ticket),
        mensaje=?,xml=COALESCE(?,xml),cdr=COALESCE(?,cdr)
       WHERE id=? AND ambiente=? AND comprobante_id=? AND estado IN ('ENVIANDO','PENDIENTE_CDR','POR_VERIFICAR')
         AND (estado <> 'PENDIENTE_CDR' OR ? IN ('PENDIENTE_CDR','ACEPTADO','OBSERVADO','RECHAZADO'))`,
      [estado, resultado?.lote ?? null, resultado?.ticket ?? null, mensaje, xml, cdr, bajaId, ambiente, comprobanteId, estado],
    );
    if (actualizadas.affectedRows && ["ACEPTADO", "OBSERVADO"].includes(estado) && cdr?.length) {
      await conexion.execute(
        `UPDATE ${tablasFacturacion(ambiente).comprobantes} SET estado='DADO_DE_BAJA'
         WHERE id=? AND estado IN ('ACEPTADO','OBSERVADO')`, [comprobanteId],
      );
      await anularPedidosDeBaja(conexion, bajaId);
    }
    if (actualizadas.affectedRows && esResultadoFinalSunat(estado)) {
      await registrarAvisoSunat(conexion, ambiente, "BAJA", bajaId, estado, mensaje);
    }
  });
}
