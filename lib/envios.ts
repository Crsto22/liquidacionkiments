import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import type { AuthUser } from "@/lib/auth/types";
import { ErrorPedido, esId, texto } from "@/lib/datos-pedido";
import { getDb } from "@/lib/db";
import {
  esEstadoProgramado, esFechaEnvio, hoyEnvios, maximoLoteEnvios, puedeReprogramarEnvios,
  type Envio, type EnvioProgramado, type EstadoEnvio, type EventoEnvio,
} from "@/lib/envios-types";
import type { EstadoPedido } from "@/lib/pedidos-types";
import { transaccionPedidos } from "@/lib/transaccion-pedidos";

type OperadorEnvio = Pick<AuthUser, "idUsuario" | "nombre" | "apellido" | "rol">;
type PedidoEnvio = RowDataPacket & { pedidoId: string; pago: EstadoPedido; estado: EstadoEnvio | null; fechaEnvio: string | null };
type FilaEnvio = RowDataPacket & { pedidoId: string; fechaEnvio: string | null; nota: string | null; estado: EstadoEnvio; programadoPor: string | null };
type FilaEvento = RowDataPacket & Omit<EventoEnvio, "registradoEn"> & { registradoEpoch: string | number };

export async function listarEnvios(): Promise<Envio[]> {
  const [filas] = await getDb().query<FilaEnvio[]>(`
    SELECT CAST(e.pedido_id AS CHAR) AS pedidoId, DATE_FORMAT(e.fecha_envio, '%Y-%m-%d') AS fechaEnvio,
      e.nota, e.estado, h.usuario_nombre AS programadoPor
    FROM envios e
    LEFT JOIN historial_envios h ON h.pedido_id = e.pedido_id AND h.accion = 'Programado'`);
  return filas.map(({ pedidoId, fechaEnvio, estado, nota, programadoPor }) =>
    estado === "Por programar" || !fechaEnvio
      ? { pedidoId, fechaEnvio: null, estado: "Por programar", programadoPor: programadoPor ?? undefined }
      : { pedidoId, fechaEnvio, estado, nota: nota ?? undefined, programadoPor: programadoPor ?? undefined });
}

export async function listarHistorialEnvio(pedidoId: unknown): Promise<EventoEnvio[]> {
  if (!esId(pedidoId)) throw new ErrorPedido("Selecciona un pedido válido.");
  const [filas] = await getDb().execute<FilaEvento[]>(
    `SELECT CAST(id AS CHAR) AS id, accion, DATE_FORMAT(fecha_anterior, '%Y-%m-%d') AS fechaAnterior,
      DATE_FORMAT(fecha_nueva, '%Y-%m-%d') AS fechaNueva, usuario_nombre AS usuario,
      UNIX_TIMESTAMP(registrado_en) AS registradoEpoch
     FROM historial_envios WHERE pedido_id = CAST(? AS UNSIGNED) ORDER BY historial_envios.id DESC`,
    [pedidoId],
  );
  return filas.map(({ registradoEpoch, ...fila }) => ({
    ...fila, registradoEn: new Date(Number(registradoEpoch) * 1000).toISOString(),
  }));
}

async function registrarHistorial(
  conexion: PoolConnection, pedidoId: string, operador: OperadorEnvio,
  accion: EventoEnvio["accion"], fechaAnterior: string | null, fechaNueva: string | null,
) {
  const usuario = [operador.nombre, operador.apellido].join(" ").trim().replace(/\s+/g, " ");
  await conexion.execute(
    `INSERT INTO historial_envios (pedido_id, accion, fecha_anterior, fecha_nueva, usuario_id, usuario_nombre)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [pedidoId, accion, fechaAnterior, fechaNueva, operador.idUsuario, usuario.slice(0, 255) || "Usuario #" + operador.idUsuario],
  );
}

function validarIds(valor: unknown): string[] {
  if (!Array.isArray(valor) || !valor.length || !valor.every(esId)) {
    throw new ErrorPedido("Selecciona pedidos válidos.");
  }
  return [...new Set(valor)];
}

async function bloquearPedidos(conexion: PoolConnection, ids: string[]) {
  const [pagos] = await conexion.execute<(RowDataPacket & Pick<PedidoEnvio, "pedidoId" | "pago">)[]>(
    `SELECT CAST(id AS CHAR) AS pedidoId, estado AS pago
     FROM pedidos WHERE id IN (${ids.map(() => "CAST(? AS UNSIGNED)").join(", ")})
     ORDER BY pedidos.id FOR UPDATE`,
    ids,
  );
  const [envios] = await conexion.execute<(RowDataPacket & Pick<PedidoEnvio, "pedidoId" | "estado" | "fechaEnvio">)[]>(
    `SELECT CAST(pedido_id AS CHAR) AS pedidoId, estado, DATE_FORMAT(fecha_envio, '%Y-%m-%d') AS fechaEnvio
     FROM envios WHERE pedido_id IN (${ids.map(() => "CAST(? AS UNSIGNED)").join(", ")})`,
    ids,
  );
  const porPedido = new Map(envios.map((envio) => [envio.pedidoId, envio]));
  return pagos.map(({ pedidoId, pago }) => {
    const envio = porPedido.get(pedidoId);
    return { pedidoId, pago, estado: envio?.estado ?? null, fechaEnvio: envio?.fechaEnvio ?? null };
  });
}

export async function programarEnvios(body: Record<string, unknown>, operador: OperadorEnvio) {
  const ids = validarIds(body.pedidos);
  const fecha = body.fechaEnvio;
  if (!esFechaEnvio(fecha) || fecha < hoyEnvios()) throw new ErrorPedido("Selecciona una fecha de envío válida desde hoy.");
  const nota = texto(body.nota, 16000, "Nota") || null;

  await transaccionPedidos(async (conexion) => {
    const pedidos = await bloquearPedidos(conexion, ids);
    if (pedidos.length !== ids.length || pedidos.some((pedido) => pedido.pago !== "Pagado")) {
      throw new ErrorPedido("Todos los pedidos deben estar pagados para programar el envío.", 409);
    }
    if (!puedeReprogramarEnvios(operador.rol) && pedidos.some((pedido) => pedido.estado !== null)) {
      throw new ErrorPedido("Solo los administradores pueden reprogramar un envío.", 403);
    }
    for (const { pedidoId, estado, fechaEnvio } of pedidos) {
      await conexion.execute(
        `INSERT INTO envios (pedido_id, fecha_envio, nota, estado) VALUES (?, ?, ?, 'Programado')
         ON DUPLICATE KEY UPDATE fecha_envio = ?, nota = ?, estado = IF(estado = 'Por programar', 'Programado', estado)`,
        [pedidoId, fecha, nota, fecha, nota],
      );
      if (fechaEnvio !== fecha) {
        await registrarHistorial(conexion, pedidoId, operador, estado ? "Reprogramado" : "Programado", fechaEnvio, fecha);
      }
    }
  });
}

export async function cambiarEstadoEnvio(body: Record<string, unknown>) {
  const { pedidoId, estado } = body;
  if (!esId(pedidoId)) throw new ErrorPedido("Selecciona un pedido válido.");
  if (estado !== "En camino" && estado !== "Entregado") throw new ErrorPedido("El estado de envío no es válido.");
  await transaccionPedidos(async (conexion) => {
    const [pedido] = await bloquearPedidos(conexion, [pedidoId]);
    if (!pedido?.estado || pedido.estado === "Por programar") throw new ErrorPedido("El envío debe estar programado.", 409);
    if (pedido.estado === estado) return;

    if (estado === "En camino" && (pedido.estado !== "Programado" || pedido.pago !== "Pagado")) {
      throw new ErrorPedido("El envío debe estar programado y el pedido pagado para marcarlo en camino.", 409);
    }
    if (estado === "Entregado" && pedido.estado !== "En camino") {
      throw new ErrorPedido("El envío debe estar en camino para marcarlo entregado.", 409);
    }
    await conexion.execute("UPDATE envios SET estado = ? WHERE pedido_id = CAST(? AS UNSIGNED)", [estado, pedidoId]);
  });
}

export async function quitarProgramacion(body: Record<string, unknown>, operador: OperadorEnvio) {
  if (!puedeReprogramarEnvios(operador.rol)) throw new ErrorPedido("Solo los administradores pueden quitar una programación.", 403);
  const { pedidoId, estado } = body;
  if (!esId(pedidoId) || !esEstadoProgramado(estado)) throw new ErrorPedido("La programación a quitar no es válida.");
  await transaccionPedidos(async (conexion) => {
    const [pedido] = await bloquearPedidos(conexion, [pedidoId]);
    if (!pedido?.estado || pedido.estado === "Por programar") return;
    if (pedido.estado !== estado || pedido.pago !== "Pagado") {
      throw new ErrorPedido("El estado cambió en otro equipo o el pedido dejó de estar pagado. Actualiza la lista.", 409);
    }
    // Conservar la fila impide que otro navegador vuelva a importar una programación eliminada.
    await conexion.execute(
      "UPDATE envios SET estado = 'Por programar', fecha_envio = NULL, nota = NULL WHERE pedido_id = CAST(? AS UNSIGNED)",
      [pedidoId],
    );
    await registrarHistorial(conexion, pedidoId, operador, "Programación retirada", pedido.fechaEnvio, null);
  });
}

export async function importarEnviosLocales(valor: unknown) {
  if (!Array.isArray(valor) || valor.length > maximoLoteEnvios) throw new ErrorPedido("El lote de envíos locales no es válido.");
  const registros = new Map<string, EnvioProgramado>();
  for (const entrada of valor) {
    if (!entrada || typeof entrada !== "object") continue;
    const { pedidoId, fechaEnvio, estado, nota } = entrada as Record<string, unknown>;
    if (!esId(pedidoId) || !esFechaEnvio(fechaEnvio) || !esEstadoProgramado(estado)) continue;
    registros.set(pedidoId, { pedidoId, fechaEnvio, estado, nota: typeof nota === "string" ? nota.trim().slice(0, 16000) : undefined });
  }
  if (!registros.size) return;

  await transaccionPedidos(async (conexion) => {
    const pedidos = await bloquearPedidos(conexion, [...registros.keys()]);
    for (const pedido of pedidos) {
      if (pedido.estado || pedido.pago !== "Pagado") continue;
      const envio = registros.get(pedido.pedidoId);
      if (!envio) continue;
      await conexion.execute(
        "INSERT INTO envios (pedido_id, fecha_envio, nota, estado) VALUES (?, ?, ?, ?)",
        [envio.pedidoId, envio.fechaEnvio, envio.nota || null, envio.estado],
      );
    }
  });
}
