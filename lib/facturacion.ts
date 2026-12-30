import { randomUUID } from "node:crypto";
import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { ErrorPedido, esId, texto } from "@/lib/datos-pedido";
import { ambienteFacturacion, bajaPendienteSql, tablasFacturacion } from "@/lib/facturacion-ambiente";
import { getDb } from "@/lib/db";
import { esResultadoFinalSunat, registrarAvisoSunat } from "@/lib/notificaciones-sunat";
import { consumidorFinal } from "@/lib/facturacion-types";
import { transaccionPedidos } from "@/lib/transaccion-pedidos";
import type {
  ArchivoComprobante, ComprobanteBeta, ComprobantePedido, DatosFacturacion, EventoComprobante, LineaComprobante, SerieBeta, TipoComprobante,
} from "@/lib/facturacion-types";

type Solicitud = {
  id: string;
  tipo: TipoComprobante;
  serie: string;
  correlativo: number;
  emision: string;
  cliente: DatosFacturacion;
  lineas: LineaComprobante[];
};

type FilaComprobante = RowDataPacket & {
  id: string;
  estado: string;
  mensaje: string | null;
  total: string;
  solicitud: Solicitud | string;
  tieneXml: number;
  tieneCdr: number;
  tienePdf: number;
  bajaPendiente: number;
};

const seleccionarComprobantes = () => `SELECT id, estado, mensaje, total, solicitud, ${bajaPendienteSql("c.id")} AS bajaPendiente,
  xml IS NOT NULL AS tieneXml, cdr IS NOT NULL AS tieneCdr, pdf IS NOT NULL AS tienePdf
  FROM ${tablasFacturacion().comprobantes} c`;
const fechaLima = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Lima", dateStyle: "short", timeStyle: "medium",
});

export function interpretarDatosFacturacion(body: Record<string, unknown> | null): DatosFacturacion {
  const documento = body?.documento;
  if (documento !== "DNI" && documento !== "RUC" && documento !== "CE" && documento !== "SIN_DOC") {
    throw new ErrorPedido("Selecciona el tipo de documento.");
  }
  const numero = documento === "SIN_DOC" ? "" : texto(body?.numero, 20, "Documento").toUpperCase();
  if ((documento === "DNI" && !/^\d{8}$/.test(numero)) || (documento === "RUC" && !/^\d{11}$/.test(numero))) {
    throw new ErrorPedido(`Ingresa un ${documento} de ${documento === "DNI" ? 8 : 11} dígitos.`);
  }
  if (documento === "CE" && !/^[A-Z0-9]{6,20}$/.test(numero)) {
    throw new ErrorPedido("Ingresa un carné de extranjería de 6 a 20 caracteres alfanuméricos.");
  }
  const nombre = texto(body?.nombre, 200, "Nombres o razón social");
  const direccion = texto(body?.direccion, 250, "Dirección");
  if (!nombre) throw new ErrorPedido("Ingresa los nombres o la razón social.");
  return { documento, numero, nombre, direccion };
}

export async function datosFacturacion(clienteId: string) {
  const [filas] = await getDb().execute<(RowDataPacket & DatosFacturacion)[]>(
    "SELECT documento, numero, nombre, direccion FROM cliente_facturacion WHERE cliente_id=?", [clienteId],
  );
  return filas[0] ?? null;
}

export async function guardarDatosFacturacion(clienteId: string, datos: DatosFacturacion) {
  await transaccionPedidos(async (conexion) => {
    const [clientes] = await conexion.execute<RowDataPacket[]>("SELECT id FROM clientes WHERE id=? FOR UPDATE", [clienteId]);
    if (!clientes.length) throw new ErrorPedido("No se encontró el cliente.", 404);
    await guardarFicha(conexion, clienteId, datos);
  });
}

export async function guardarFicha(conexion: PoolConnection, clienteId: string, datos: DatosFacturacion) {
  await conexion.execute(
    `INSERT INTO cliente_facturacion (cliente_id,documento,numero,nombre,direccion) VALUES (?,?,?,?,?)
     ON DUPLICATE KEY UPDATE documento=?, numero=?, nombre=?, direccion=?`,
    [clienteId, datos.documento, datos.numero, datos.nombre, datos.direccion,
      datos.documento, datos.numero, datos.nombre, datos.direccion],
  );
}

export async function listarSeries(): Promise<SerieBeta[]> {
  const [filas] = await getDb().query<(SerieBeta & RowDataPacket)[]>(
    `SELECT tipo, serie, ultimo, activa FROM ${tablasFacturacion().series} ORDER BY tipo`,
  );
  return filas.map((fila) => ({ ...fila, activa: Boolean(fila.activa) }));
}

export async function cambiarSerie(tipo: unknown, activa: unknown) {
  if ((tipo !== "BOLETA" && tipo !== "FACTURA") || typeof activa !== "boolean") {
    throw new ErrorPedido("Selecciona la serie y su estado.");
  }
  await getDb().execute(`UPDATE ${tablasFacturacion().series} SET activa=? WHERE tipo=?`, [activa, tipo]);
}

function convertir(fila: FilaComprobante): ComprobanteBeta {
  const solicitud: Solicitud = typeof fila.solicitud === "string" ? JSON.parse(fila.solicitud) : fila.solicitud;
  return {
    ...solicitud, id: fila.id, estado: fila.estado, mensaje: fila.mensaje, total: fila.total,
    bajaPendiente: Boolean(fila.bajaPendiente),
    archivos: { xml: Boolean(fila.tieneXml), cdr: Boolean(fila.tieneCdr), pdf: Boolean(fila.tienePdf || fila.tieneXml), ticket: Boolean(fila.tieneXml) },
  };
}

export async function consultarComprobantes(id?: string) {
  const [filas] = id
    ? await getDb().execute<FilaComprobante[]>(`${seleccionarComprobantes()} WHERE id=?`, [id])
    : await getDb().query<FilaComprobante[]>(`${seleccionarComprobantes()} ORDER BY emision DESC, correlativo DESC`);
  return filas.map(convertir);
}

export async function historialEmision(id: string): Promise<EventoComprobante[]> {
  const [filas] = await getDb().execute<RowDataPacket[]>(
    `SELECT estado,mensaje,UNIX_TIMESTAMP(creado_en) AS fechaEpoch FROM notificaciones_sunat
     WHERE ambiente=? AND tipo='EMISION' AND comprobante_id=? ORDER BY id`, [ambienteFacturacion(), id],
  );
  return filas.map(({ estado, mensaje, fechaEpoch }) => ({ estado, mensaje, fecha: new Date(Number(fechaEpoch) * 1000).toISOString() }));
}

export async function historialComprobantesPedido(pedidoId: string, actual?: string): Promise<ComprobantePedido[]> {
  const [filas] = await getDb().execute<(RowDataPacket & ComprobantePedido)[]>(
    `SELECT id,tipo,serie,correlativo,estado,DATE_FORMAT(emision,'%Y-%m-%dT%H:%i:%s') AS emision
     FROM ${tablasFacturacion().comprobantes}
     WHERE id=? OR (estado='DADO_DE_BAJA' AND JSON_CONTAINS(solicitud->'$.lineas[*].pedidoId',JSON_QUOTE(?)))
     ORDER BY emision DESC, correlativo DESC`, [actual ?? null, pedidoId],
  );
  return filas;
}

function reserva(body: Record<string, unknown> | null, usuarioId: number) {
  const tipo = body?.tipo;
  const ids = body?.pedidoIds;
  if (tipo !== "BOLETA" && tipo !== "FACTURA") throw new ErrorPedido("Selecciona boleta o factura.");
  if (!Array.isArray(ids) || !ids.length || ids.length > 100 || !ids.every(esId)) {
    throw new ErrorPedido("Selecciona entre 1 y 100 pedidos válidos.");
  }
  if (body?.clienteId != null && !esId(body.clienteId)) throw new ErrorPedido("Selecciona un cliente válido.");
  const clienteId = esId(body?.clienteId) ? body.clienteId : null;
  const pedidoIds = [...new Set<string>(ids)].sort();
  const reemplaza = Array.isArray(body?.reemplaza) && body.reemplaza.every((id) => typeof id === "string" && esComprobanteId(id))
    ? new Set<string>(body.reemplaza) : new Set<string>();
  return transaccionPedidos(async (conexion) => {
    const marcas = pedidoIds.map(() => "?").join(",");
    const [pedidos] = await conexion.execute<RowDataPacket[]>(
      `SELECT CAST(p.id AS CHAR) AS id, CAST(p.cliente_id AS CHAR) AS clienteId,
         p.codigo, p.conjunto, p.color, p.talla, p.total, p.estado, p.regalo
       FROM pedidos p WHERE p.id IN (${marcas}) ORDER BY p.id FOR UPDATE`, pedidoIds,
    );
    if (pedidos.length !== pedidoIds.length) throw new ErrorPedido("Uno de los pedidos ya no existe.", 404);
    if (ambienteFacturacion() === "PRODUCCION") {
      const [bajasBeta] = await conexion.execute<RowDataPacket[]>(
        `SELECT 1 FROM comprobante_beta_pedidos v JOIN bajas_comprobantes b
         ON b.comprobante_id=v.comprobante_id AND b.ambiente='BETA'
         WHERE v.pedido_id IN (${marcas}) AND b.tipo_baja='CANCELACION'
           AND b.estado NOT IN ('ACEPTADO','OBSERVADO','RECHAZADO','NO_ELEGIBLE') LIMIT 1`, pedidoIds,
      );
      if (bajasBeta.length) throw new ErrorPedido("Uno de los pedidos tiene una baja por cancelación en curso en BETA.", 409);
    }
    const [vinculos] = await conexion.execute<RowDataPacket[]>(
      `SELECT c.id, c.estado, CAST(c.cliente_id AS CHAR) AS receptorId FROM ${tablasFacturacion().pedidos} v
       JOIN ${tablasFacturacion().comprobantes} c ON c.id=v.comprobante_id WHERE v.pedido_id IN (${marcas})`, pedidoIds,
    );
    if (vinculos.some((vinculo) => vinculo.estado !== "DADO_DE_BAJA")) {
      if (vinculos.some((vinculo) => vinculo.id !== vinculos[0].id)) {
        throw new ErrorPedido("Hay pedidos que ya pertenecen a otro comprobante.", 409);
      }
      const [filas] = await conexion.execute<FilaComprobante[]>(
        `${seleccionarComprobantes()} WHERE id=?`, [vinculos[0].id],
      );
      const previo = convertir(filas[0]);
      if (previo.tipo === tipo && vinculos[0].receptorId === clienteId && previo.lineas.length === pedidoIds.length &&
          previo.lineas.map((linea) => linea.pedidoId).sort().every((id, i) => id === pedidoIds[i])) {
        return previo.id;
      }
      throw new ErrorPedido("Hay pedidos que ya pertenecen a otro comprobante.", 409);
    }
    if (vinculos.some((vinculo) => !reemplaza.has(vinculo.id))) {
      throw new ErrorPedido("Selecciona los pedidos desde el flujo de reemplazo de un comprobante dado de baja.", 409);
    }
    const fichas = new Set(pedidos.map((pedido) => pedido.clienteId ?? clienteId));
    if (fichas.size > 1) {
      throw new ErrorPedido("Emite por separado los pedidos que queden en fichas distintas.", 409);
    }
    if (pedidos.some((pedido) => pedido.estado !== "Pagado" || pedido.regalo || Number(pedido.total) <= 0)) {
      throw new ErrorPedido("Selecciona únicamente prendas pagadas por completo y con importe mayor a cero.");
    }
    const centimos = pedidos.reduce((suma, pedido) => suma + Math.round(Number(pedido.total) * 100), 0);
    let cliente = consumidorFinal;
    if (clienteId) {
      const [[ficha]] = await conexion.execute<RowDataPacket[]>(
        "SELECT nombre FROM clientes WHERE id=? FOR UPDATE", [clienteId],
      );
      if (!ficha) throw new ErrorPedido("No se encontró el cliente seleccionado.", 404);
      const [[datos]] = await conexion.execute<(DatosFacturacion & RowDataPacket)[]>(
        "SELECT documento,numero,nombre,direccion FROM cliente_facturacion WHERE cliente_id=? FOR UPDATE", [clienteId],
      );
      if (datos && datos.documento !== "SIN_DOC") {
        const { documento, numero, nombre, direccion } = datos;
        cliente = { documento, numero, nombre, direccion };
      }
    }
    if (tipo === "FACTURA" && (cliente.documento !== "RUC" || !cliente.direccion.trim())) {
      throw new ErrorPedido("Selecciona un cliente con RUC, razón social y dirección para la factura.");
    }
    if (tipo === "BOLETA" && centimos > 70000 && cliente.documento === "SIN_DOC") {
      throw new ErrorPedido("Para una boleta mayor a S/ 700, elige un cliente identificado.");
    }
    if (clienteId) {
      const codigos = [...new Set(pedidos.map((pedido) => String(pedido.codigo)))].sort();
      await conexion.execute(
        `INSERT INTO cliente_codigos (cliente_id,codigo) VALUES ${codigos.map(() => "(?,?)").join(",")}
         ON DUPLICATE KEY UPDATE codigo=cliente_codigos.codigo`,
        codigos.flatMap((codigo) => [clienteId, codigo]),
      );
      await conexion.execute(
        `UPDATE pedidos p JOIN clientes c ON c.id=? SET p.cliente_id=c.id,p.nombre_cliente=LEFT(c.nombre,150)
         WHERE p.id IN (${marcas}) AND p.cliente_id IS NULL`,
        [clienteId, ...pedidoIds],
      );
    }
    const [series] = await conexion.execute<(SerieBeta & RowDataPacket)[]>(
      `SELECT serie,ultimo,activa FROM ${tablasFacturacion().series} WHERE tipo=? FOR UPDATE`, [tipo],
    );
    const serie = series[0];
    if (!serie?.activa || serie.ultimo >= 99999999) throw new ErrorPedido("La serie no está disponible.", 409);
    const correlativo = serie.ultimo + 1;
    const id = randomUUID();
    const emision = fechaLima.format(new Date()).replace(" ", "T");
    const lineas = pedidos.map((pedido): LineaComprobante => ({
      pedidoId: pedido.id, codigo: pedido.codigo,
      descripcion: [pedido.conjunto, pedido.color, pedido.talla].filter(Boolean).join(" · "),
      importe: String(pedido.total),
    }));
    const solicitud: Solicitud = { id, tipo, serie: serie.serie, correlativo, emision, cliente, lineas };
    await conexion.execute(`UPDATE ${tablasFacturacion().series} SET ultimo=? WHERE tipo=?`, [correlativo, tipo]);
    await conexion.execute(
      `INSERT INTO ${tablasFacturacion().comprobantes} (id,cliente_id,tipo,serie,correlativo,estado,total,emision,solicitud,creado_por)
       VALUES (?,?,?,?,?,'PENDIENTE_ENVIO',?,?,?,?)`,
      [id, clienteId, tipo, serie.serie, correlativo, (centimos / 100).toFixed(2), emision, JSON.stringify(solicitud), usuarioId],
    );
    await conexion.execute(
      `INSERT INTO ${tablasFacturacion().pedidos} (pedido_id,comprobante_id) VALUES ${pedidoIds.map(() => "(?,?)").join(",")}
       ON DUPLICATE KEY UPDATE comprobante_id=?`,
      [...pedidoIds.flatMap((pedidoId) => [pedidoId, id]), id],
    );
    return id;
  });
}

export function backendFacturacion(ambiente = ambienteFacturacion()) {
  const url = (ambiente === "BETA" ? process.env.LIQUIDACIONES_FACTURACION_BETA_URL :
    process.env.LIQUIDACIONES_FACTURACION_PRODUCCION_URL || process.env.BACKEND_URL)?.trim().replace(/\/+$/, "");
  const token = (ambiente === "BETA" ? process.env.LIQUIDACIONES_FACTURACION_BETA_TOKEN :
    process.env.LIQUIDACIONES_FACTURACION_PRODUCCION_TOKEN)?.trim();
  if (!url || !token || token.length < 32) {
    throw new ErrorPedido("Falta configurar la conexión con el backend de facturación.", 503);
  }
  return (path: string, body?: string) => fetch(`${url}/api/liquidaciones/facturacion-${ambiente.toLowerCase()}${path}`, {
    method: body ? "POST" : "GET",
    headers: { "X-Liquidaciones-Token": token, "Content-Type": "application/json" },
    body, redirect: "error", cache: "no-store",
    signal: AbortSignal.timeout(body ? 90000 : /^\/(resultado|baja)\//.test(path) ? 65000 : 10000),
  });
}

export async function encolarComprobante(body: Record<string, unknown> | null, usuarioId: number) {
  const id = await reserva(body, usuarioId);
  return (await consultarComprobantes(id))[0];
}

export async function reintentarPreparacionComprobante(id: string) {
  await getDb().execute(
    `UPDATE ${tablasFacturacion().comprobantes}
     SET estado='PENDIENTE_ENVIO', mensaje=NULL, envio_iniciado_en=NULL
     WHERE id=? AND estado='ERROR_PREPARACION'`, [id],
  );
  return obtenerComprobante(id);
}

export async function obtenerComprobante(id: string) {
  const [comprobante] = await consultarComprobantes(id);
  if (!comprobante) throw new ErrorPedido("No se encontró el comprobante.", 404);
  return comprobante;
}

export async function enviarComprobantePendiente(
  id: string, ambiente: ReturnType<typeof ambienteFacturacion>, enviar: ReturnType<typeof backendFacturacion>,
) {
  const { comprobantes } = tablasFacturacion(ambiente);
  const [[fila]] = await getDb().execute<RowDataPacket[]>(
    `SELECT solicitud FROM ${comprobantes} WHERE id=? AND estado IN ('PENDIENTE_ENVIO','PENDIENTE')`, [id],
  );
  if (!fila) return;
  const solicitud = typeof fila.solicitud === "string" ? fila.solicitud : JSON.stringify(fila.solicitud);
  // Solo el proceso que cambia la fila a ENVIANDO puede hacer el POST.
  const [resultado] = await getDb().execute<ResultSetHeader>(
    `UPDATE ${comprobantes} SET estado='ENVIANDO', mensaje=NULL, envio_iniciado_en=CURRENT_TIMESTAMP(3)
     WHERE id=? AND estado IN ('PENDIENTE_ENVIO','PENDIENTE')`, [id],
  );
  if (!resultado.affectedRows) return;

  const respuesta = await enviar("", solicitud).catch(() => null);
  if (!await aplicarResultado(id, respuesta, false, ambiente)) {
    await getDb().execute(
      `UPDATE ${comprobantes} SET estado='POR_VERIFICAR', mensaje=? WHERE id=? AND estado='ENVIANDO'`,
      ["El envío quedó por verificar. Se consultará el resultado con el mismo número.", id],
    );
  }
}

export async function revisarResultadoEmision(id: string, ambiente = ambienteFacturacion()) {
  const tabla = tablasFacturacion(ambiente).comprobantes;
  await getDb().execute(
    `UPDATE ${tabla} SET estado='POR_VERIFICAR', mensaje=?
     WHERE id=? AND estado='ENVIANDO'
       AND (envio_iniciado_en <= CURRENT_TIMESTAMP - INTERVAL 2 MINUTE
         OR (envio_iniciado_en IS NULL AND emision <= UTC_TIMESTAMP() - INTERVAL 302 MINUTE))`,
    ["El intento quedó por verificar. Se consultará el resultado con el mismo número.", id],
  );
  const [[fila]] = await getDb().execute<RowDataPacket[]>(
    `SELECT serie,correlativo,DATE_FORMAT(emision,'%Y-%m-%d') AS fecha
     FROM ${tabla} WHERE id=? AND estado='POR_VERIFICAR'`,
    [id],
  );
  if (!fila) return false;
  const referencia = new URLSearchParams({
    serie: fila.serie, correlativo: String(fila.correlativo), fecha: fila.fecha,
  });
  const respuesta = await backendFacturacion(ambiente)(`/resultado/${id}?${referencia}`).catch(() => null);
  return aplicarResultado(id, respuesta, true, ambiente);
}

async function aplicarResultado(id: string, respuesta: Response | null, recuperado: boolean, ambiente = ambienteFacturacion()) {
  const datos = respuesta?.ok ? await respuesta.json().catch(() => null) : null;
  const permitidos = ["ACEPTADO", "OBSERVADO", "RECHAZADO", "POR_VERIFICAR"];
  if (!recuperado) permitidos.push("ERROR_PREPARACION");
  if (!datos || !permitidos.includes(datos.estado)) return false;
  const mensaje = typeof datos.mensaje === "string" ? datos.mensaje.slice(0, 500) : "";
  const archivos = [datos.xml, datos.cdr, datos.pdf].map((valor) =>
    typeof valor === "string" && valor.length <= 8000000 ? Buffer.from(valor, "base64") : null);
  await transaccionPedidos(async (conexion) => {
    const [actualizadas] = await conexion.execute<ResultSetHeader>(
      `UPDATE ${tablasFacturacion(ambiente).comprobantes}
       SET estado=?, mensaje=?, xml=COALESCE(?,xml), cdr=COALESCE(?,cdr), pdf=COALESCE(?,pdf)
       WHERE id=? AND estado IN ('ENVIANDO','POR_VERIFICAR')`,
      [datos.estado, mensaje, ...archivos, id],
    );
    if (actualizadas.affectedRows && esResultadoFinalSunat(datos.estado)) {
      await registrarAvisoSunat(conexion, ambiente, "EMISION", id, datos.estado, mensaje);
    }
  });
  return true;
}

export function esComprobanteId(valor: string) {
  return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(valor);
}

export async function descargarArchivo(id: string, tipo: ArchivoComprobante) {
  if (tipo === "ticket" || tipo === "pdf") {
    const [filas] = await getDb().execute<RowDataPacket[]>(
      `SELECT serie,correlativo,solicitud,estado,xml FROM ${tablasFacturacion().comprobantes} WHERE id=?`, [id],
    );
    const fila = filas[0];
    if (!fila?.xml) {
      if (!fila || tipo === "ticket") return undefined;
      const [[guardado]] = await getDb().execute<RowDataPacket[]>(
        `SELECT serie,correlativo,pdf AS archivo FROM ${tablasFacturacion().comprobantes} WHERE id=?`, [id],
      );
      return guardado;
    }
    const solicitud = typeof fila.solicitud === "string" ? JSON.parse(fila.solicitud) : fila.solicitud;
    const respuesta = await backendFacturacion()(`/${tipo}`, JSON.stringify({
      solicitud, estado: fila.estado, xml: Buffer.from(fila.xml).toString("base64"),
    })).catch(() => null);
    if (!respuesta?.ok || respuesta.headers.get("Content-Type")?.split(";")[0] !== "application/pdf") {
      throw new ErrorPedido(`No se pudo generar el ${tipo === "ticket" ? "ticket" : "PDF"} del comprobante.`, 502);
    }
    return { serie: fila.serie, correlativo: fila.correlativo, archivo: new Uint8Array(await respuesta.arrayBuffer()) };
  }
  const [filas] = await getDb().execute<RowDataPacket[]>(
    `SELECT serie,correlativo,${tipo} AS archivo FROM ${tablasFacturacion().comprobantes} WHERE id=?`, [id],
  );
  return filas[0];
}
