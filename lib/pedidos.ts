import {
  type Pool,
  type PoolConnection,
  type ResultSetHeader,
  type RowDataPacket,
} from "mysql2/promise";
import { bloquearCuentaActiva } from "@/lib/cuentas-cobro";
import { urlsFotoTikTok } from "@/lib/clientes-foto";
import type { BancoCobro } from "@/lib/cuentas-cobro-types";
import { getDb } from "@/lib/db";
import { ambienteFacturacion, bajaPendienteSql, tablasFacturacion } from "@/lib/facturacion-ambiente";
import { ErrorPedido, interpretarPago, texto } from "@/lib/datos-pedido";
import { buscarGrupoCobro, sincronizarCobro } from "@/lib/cobros";
import { transaccionPedidos } from "@/lib/transaccion-pedidos";
import {
  type Cliente,
  type EstadoPedido,
  type MetodoPago,
  type Pedido,
  type RegistroPedido,
} from "@/lib/pedidos-types";

export { ErrorPedido } from "@/lib/datos-pedido";

interface FilaPedido extends RowDataPacket {
  id: string;
  fecha_epoch: string;
  codigo: string;
  conjunto: string;
  tipo: string | null;
  color: string | null;
  talla: string | null;
  total: string;
  regalo: number;
  estado: EstadoPedido;
  live: string | null;
  live_sala_id: string | null;
  nombre_cliente: string | null;
  cliente_id: string | null;
  grupo_cobro_id: string | null;
  cliente_tiene_foto: number;
  comentario_id: string | null;
  metodo_pago: MetodoPago | null;
  codigo_operacion: string | null;
  fecha_operacion: string | null;
  cuenta_cobro_id: string | null;
  cuenta_titular: string | null;
  cuenta_banco: BancoCobro | null;
  comprobante_id?: string | null;
  comprobante_estado?: string | null;
  baja_pendiente?: number;
}

const campos = `CAST(id AS CHAR) AS id, UNIX_TIMESTAMP(creado_en) AS fecha_epoch, codigo, conjunto,
  tipo, color, talla, total, regalo, estado, live, live_sala_id, nombre_cliente,
  CAST(cliente_id AS CHAR) AS cliente_id, CAST(grupo_cobro_id AS CHAR) AS grupo_cobro_id,
  EXISTS (SELECT 1 FROM clientes WHERE clientes.id = pedidos.cliente_id AND foto_ruta IS NOT NULL) AS cliente_tiene_foto,
  comentario_id, metodo_pago, codigo_operacion,
  DATE_FORMAT(fecha_operacion, '%Y-%m-%d') AS fecha_operacion,
  CAST(cuenta_cobro_id AS CHAR) AS cuenta_cobro_id, cuenta_titular, cuenta_banco`;

const zonaHoraria = "America/Lima";
const fechaISO = new Intl.DateTimeFormat("sv-SE", { timeZone: zonaHoraria });
const fechaVisible = new Intl.DateTimeFormat("es-PE", {
  timeZone: zonaHoraria,
  day: "2-digit",
  month: "short",
  year: "numeric",
});

function mapear(fila: FilaPedido): Pedido {
  const fecha = new Date(Number(fila.fecha_epoch) * 1000);
  return {
    id: fila.id,
    numero: fila.id,
    fecha: fechaVisible.format(fecha),
    fechaISO: fechaISO.format(fecha),
    creadoEn: fecha.toISOString(),
    codigo: fila.codigo,
    conjunto: fila.conjunto,
    tipo: fila.tipo ?? undefined,
    color: fila.color ?? "",
    talla: fila.talla ?? "",
    total: Number(fila.total),
    estado: fila.estado,
    live: fila.live ?? undefined,
    liveSalaId: fila.live_sala_id ?? undefined,
    regalo: Boolean(fila.regalo),
    cliente: fila.nombre_cliente ?? undefined,
    clienteId: fila.cliente_id ?? undefined,
    clienteTieneFoto: Boolean(fila.cliente_tiene_foto),
    comentarioId: fila.comentario_id ?? undefined,
    grupoCobroId: fila.grupo_cobro_id ?? undefined,
    comprobanteId: fila.comprobante_id ?? undefined,
    comprobanteDadoDeBaja: fila.comprobante_estado === "DADO_DE_BAJA",
    bajaPendiente: Boolean(fila.baja_pendiente),
    pago: fila.metodo_pago && fila.codigo_operacion && fila.fecha_operacion
      ? {
          metodo: fila.metodo_pago, codigoOperacion: fila.codigo_operacion, fechaOperacion: fila.fecha_operacion,
          cuenta: fila.cuenta_cobro_id && fila.cuenta_titular
            ? { id: fila.cuenta_cobro_id, titular: fila.cuenta_titular, banco: fila.cuenta_banco }
            : undefined,
        }
      : undefined,
  };
}

export function interpretarRegistro(body: Record<string, unknown> | null): RegistroPedido {
  if (!body) throw new ErrorPedido("Los datos del pedido no son válidos.");
  const codigo = texto(body.codigo, 4, "Código del cliente");
  if (!/^\d{4}$/.test(codigo)) throw new ErrorPedido("El código debe tener cuatro dígitos.");
  const claveRegistro = texto(body.claveRegistro, 36, "Clave de registro");
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(claveRegistro)) {
    throw new ErrorPedido("La clave de registro no es válida.");
  }
  const conjunto = texto(body.conjunto, 200, "Conjunto");
  if (!conjunto) throw new ErrorPedido("Ingresa el nombre del conjunto.");
  const regalo = body.regalo === true;
  const total = body.total;
  if (typeof total !== "number" || !Number.isFinite(total) ||
      total > 99_999_999.99 || Number(total.toFixed(2)) !== total ||
      (regalo ? total !== 0 : total <= 0)) {
    throw new ErrorPedido("Ingresa un importe válido de hasta dos decimales.");
  }
  const clienteId = texto(body.clienteId, 20, "Cliente");
  if (clienteId && (!/^[1-9]\d{0,19}$/.test(clienteId) || BigInt(clienteId) > BigInt("18446744073709551615"))) {
    throw new ErrorPedido("Selecciona un cliente válido.");
  }
  const tiktokId = texto(body.tiktokId, 20, "ID de TikTok");
  if (tiktokId && !/^[1-9]\d{0,19}$/.test(tiktokId)) {
    throw new ErrorPedido("El ID de TikTok no es válido.");
  }
  const comentarioId = texto(body.comentarioId, 41, "Comentario");
  if (comentarioId && !/^[1-9]\d{0,19}:[1-9]\d{0,19}$/.test(comentarioId)) {
    throw new ErrorPedido("El identificador del comentario no es válido.");
  }
  const live = texto(body.live, 24, "Live").toLowerCase();
  if (live && !/^[a-z0-9._]{2,24}$/.test(live)) {
    throw new ErrorPedido("El usuario del live no es válido.");
  }
  const sala = texto(body.liveSalaId, 20, "Sala del live");
  const salaComentario = comentarioId.split(":", 1)[0];
  if (sala && (!live || !/^[1-9]\d{0,19}$/.test(sala) || (salaComentario && salaComentario !== sala))) {
    throw new ErrorPedido("El identificador de la sala no coincide con el live del pedido.");
  }
  if (clienteId && tiktokId) {
    throw new ErrorPedido("El pedido ya está asociado a la cuenta de TikTok del comentario.");
  }
  return {
    claveRegistro: claveRegistro.toLowerCase(),
    codigo,
    conjunto,
    tipo: texto(body.tipo, 80, "Tipo"),
    color: texto(body.color, 80, "Color"),
    talla: texto(body.talla, 40, "Talla"),
    total,
    regalo,
    live: live || undefined,
    liveSalaId: live ? sala || salaComentario || undefined : undefined,
    cliente: texto(body.cliente, 150, "Nombre del cliente") || undefined,
    clienteId: clienteId || undefined,
    tiktokId: tiktokId || undefined,
    comentarioId: comentarioId || undefined,
    fotoUrls: tiktokId
      ? urlsFotoTikTok([...(Array.isArray(body.fotoUrls) ? body.fotoUrls.slice(0, 6) : []), body.fotoUrl])
      : undefined,
  };
}

async function buscarPedido(conexion: Pool | PoolConnection, id: string, bloquear = false) {
  const [filas] = await conexion.execute<FilaPedido[]>(
    `SELECT ${campos} FROM pedidos WHERE id = CAST(? AS UNSIGNED)${bloquear ? " FOR UPDATE" : ""}`,
    [id],
  );
  if (!filas[0]) throw new ErrorPedido("No se encontró el pedido.", 404);
  return mapear(filas[0]);
}

const camposConComprobante = () => `${campos},
    (SELECT comprobante_id FROM ${tablasFacturacion().pedidos} WHERE pedido_id = pedidos.id) AS comprobante_id,
    (SELECT c.estado FROM ${tablasFacturacion().pedidos} v JOIN ${tablasFacturacion().comprobantes} c
      ON c.id = v.comprobante_id WHERE v.pedido_id = pedidos.id) AS comprobante_estado,
    (SELECT ${bajaPendienteSql("v.comprobante_id")} FROM ${tablasFacturacion().pedidos} v
      WHERE v.pedido_id=pedidos.id) AS baja_pendiente
    `;

export async function listarPedidos(conexion: Pool | PoolConnection = getDb()) {
  const [filas] = await conexion.query<FilaPedido[]>(`SELECT ${camposConComprobante()} FROM pedidos ORDER BY id DESC`);
  return filas.map(mapear);
}

export async function consultarDetallePedido(id: string) {
  const [[fila]] = await getDb().execute<FilaPedido[]>(
    `SELECT ${camposConComprobante()},creado_por,cerrado_por,UNIX_TIMESTAMP(cerrado_en) AS cierre_epoch
     FROM pedidos WHERE id=?`, [id],
  );
  if (!fila) throw new ErrorPedido("No se encontró el pedido.", 404);
  return {
    pedido: mapear(fila),
    registro: {
      creadoEn: new Date(Number(fila.fecha_epoch) * 1000).toISOString(),
      creadoPor: fila.creado_por as number | null,
      cerradoEn: fila.cierre_epoch == null ? null : new Date(Number(fila.cierre_epoch) * 1000).toISOString(),
      cerradoPor: fila.cerrado_por as number | null,
    },
  };
}

export async function listarClientes(codigo?: string): Promise<Cliente[]> {
  const filtro = codigo ? `WHERE EXISTS (SELECT 1 FROM cliente_codigos WHERE cliente_id=c.id AND codigo=?)
    OR EXISTS (SELECT 1 FROM pedidos WHERE cliente_id=c.id AND codigo=?)` : "";
  const [clientes] = await getDb().execute<(RowDataPacket & Cliente & {
    documento: NonNullable<Cliente["facturacion"]>["documento"] | null;
    numero: string; nombreFiscal: string; direccion: string;
  })[]>(`SELECT CAST(c.id AS CHAR) AS id,c.nombre,c.foto_ruta AS fotoRuta,
      IF(c.tiktok_id IS NULL,'MANUAL','LIVE') AS origen,c.telefono,c.correo,
      f.documento,f.numero,f.nombre AS nombreFiscal,f.direccion
    FROM clientes c LEFT JOIN cliente_facturacion f ON f.cliente_id=c.id
    ${filtro} ORDER BY c.id DESC`, codigo ? [codigo, codigo] : []);
  const codigos = new Map<string, string[]>();
  if (!codigo) {
    const [asociados] = await getDb().query<RowDataPacket[]>(`
      SELECT CAST(cliente_id AS CHAR) AS clienteId,codigo FROM cliente_codigos
      UNION SELECT CAST(cliente_id AS CHAR),codigo FROM pedidos WHERE cliente_id IS NOT NULL ORDER BY codigo`);
    for (const { clienteId, codigo } of asociados) {
      const lista = codigos.get(clienteId) ?? [];
      lista.push(codigo);
      codigos.set(clienteId, lista);
    }
  }
  return clientes.map(({ id, nombre, fotoRuta, documento, numero, nombreFiscal, direccion, origen, telefono, correo }) => ({
    id, nombre, fotoRuta, origen, telefono, correo, codigos: codigos.get(id) ?? [],
    facturacion: documento ? { documento, numero, nombre: nombreFiscal, direccion } : null,
  }));
}

export async function crearPedido(input: RegistroPedido, operador: number) {
  const db = getDb();
  const conexion = await db.getConnection();
  try {
    await conexion.beginTransaction();

    let clienteId: string | null = null;
    let nombreCliente = input.cliente ?? null;
    if (input.clienteId) {
      const [clientes] = await conexion.execute<(RowDataPacket & { nombre: string })[]>(
        "SELECT nombre FROM clientes WHERE id = CAST(? AS UNSIGNED)",
        [input.clienteId],
      );
      if (!clientes[0]) throw new ErrorPedido("No se encontró el cliente seleccionado.", 404);
      clienteId = input.clienteId;
      nombreCliente = clientes[0].nombre;
    } else if (input.tiktokId) {
      await conexion.execute(
        `INSERT INTO clientes (tiktok_id, nombre) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE nombre = COALESCE(?, nombre)`,
        [input.tiktokId, input.cliente ?? "Anónimo", input.cliente ?? null],
      );
      const [clientes] = await conexion.execute<(RowDataPacket & { id: string })[]>(
        "SELECT CAST(id AS CHAR) AS id FROM clientes WHERE tiktok_id = ?",
        [input.tiktokId],
      );
      clienteId = clientes[0].id;
    }

    if (clienteId) {
      await conexion.execute(
        `INSERT INTO cliente_codigos (cliente_id,codigo) VALUES (?,?)
         ON DUPLICATE KEY UPDATE codigo=cliente_codigos.codigo`, [clienteId, input.codigo],
      );
    }
    await conexion.execute(
      `INSERT INTO pedidos (
        clave_registro, comentario_id, cliente_id, nombre_cliente, codigo, live, live_sala_id,
        conjunto, tipo, color, talla, total, regalo, creado_por
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.claveRegistro, input.comentarioId ?? null, clienteId, nombreCliente?.slice(0, 150) ?? null,
        input.codigo, input.live ?? null, input.liveSalaId ?? null, input.conjunto, input.tipo || null,
        input.color || null, input.talla || null, input.total.toFixed(2), input.regalo, operador,
      ],
    );
    const [filas] = await conexion.execute<FilaPedido[]>(
      `SELECT ${campos} FROM pedidos WHERE clave_registro = ?`, [input.claveRegistro],
    );
    const pedido = mapear(filas[0]);
    await conexion.commit();
    return { pedido, repetido: false };
  } catch (error) {
    await conexion.rollback();
    if ((error as { code?: string }).code === "ER_DUP_ENTRY") {
      const [filas] = await conexion.execute<FilaPedido[]>(
        `SELECT ${campos} FROM pedidos WHERE clave_registro = ?`, [input.claveRegistro],
      );
      if (filas[0]) return { pedido: mapear(filas[0]), repetido: true };
    }
    throw error;
  } finally {
    conexion.release();
  }
}

export async function cerrarPedido(
  id: string,
  estado: "Pagado" | "Anulado",
  operador: number,
  body: Record<string, unknown> | null,
) {
  if (!/^[1-9]\d{0,19}$/.test(id)) throw new ErrorPedido("El pedido no es válido.");
  // La pertenencia solo puede cambiar una vez, de pedido individual a agrupado.
  // Se bloquea el grupo primero para serializar las anulaciones del mismo cobro.
  for (;;) {
    const actualizado = await transaccionPedidos(async (conexion) => {
      const { grupoCobroId } = await buscarPedido(conexion, id);
      const grupo = grupoCobroId ? await buscarGrupoCobro(conexion, grupoCobroId, true) : null;
      const pedido = await buscarPedido(conexion, id, true);
      if (pedido.grupoCobroId !== grupoCobroId) return null;
      if (estado === "Anulado") {
        for (const ambiente of ["PRODUCCION", "BETA"] as const) {
          const tablas = tablasFacturacion(ambiente);
          if (ambiente === "BETA" && ambienteFacturacion() !== "BETA") continue;
          const [[vigente]] = await conexion.execute<RowDataPacket[]>(
            `SELECT 1 FROM ${tablas.pedidos} v JOIN ${tablas.comprobantes} c ON c.id=v.comprobante_id
             WHERE v.pedido_id=? AND c.estado <> 'DADO_DE_BAJA'`, [id],
          );
          if (vigente) throw new ErrorPedido("Solicita la baja del comprobante para anular este pedido.", 409);
        }
      }
      if (grupo && pedido.estado !== "Anulado") {
        if (estado === "Pagado") throw new ErrorPedido("Registra el abono desde el grupo de cobro.", 409);
        await conexion.execute(
          "UPDATE pedidos SET estado = 'Anulado', cerrado_por = ?, cerrado_en = CURRENT_TIMESTAMP(3) WHERE id = CAST(? AS UNSIGNED)",
          [operador, id],
        );
        await sincronizarCobro(conexion, grupo, operador);
        return buscarPedido(conexion, id);
      }
      if (pedido.estado !== "Pendiente") {
        throw new ErrorPedido(`El pedido ya está ${pedido.estado.toLowerCase()}.`, 409);
      }
      const pago = estado === "Pagado" && !pedido.regalo ? interpretarPago(body) : null;
      const cuenta = pago ? await bloquearCuentaActiva(conexion, pago.cuentaId, pago.metodo) : null;
      const [resultado] = await conexion.execute<ResultSetHeader>(
        `UPDATE pedidos SET estado = ?, metodo_pago = ?, codigo_operacion = ?,
         fecha_operacion = ?, cerrado_por = ?, cerrado_en = CURRENT_TIMESTAMP(3),
         cuenta_cobro_id = ?, cuenta_titular = ?, cuenta_banco = ?
         WHERE id = CAST(? AS UNSIGNED) AND estado = 'Pendiente'`,
        [
          estado, pago?.metodo ?? null, pago?.codigoOperacion ?? null, pago?.fechaOperacion ?? null,
          operador, cuenta?.id ?? null, cuenta?.titular ?? null, cuenta?.banco ?? null, id,
        ],
      );
      if (resultado.affectedRows !== 1) throw new ErrorPedido("El pedido ya no está pendiente.", 409);
      return buscarPedido(conexion, id);
    });
    if (actualizado) return actualizado;
  }
}
