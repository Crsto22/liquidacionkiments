import type { RowDataPacket } from "mysql2/promise";
import { ErrorPedido } from "@/lib/datos-pedido";
import { transaccionPedidos } from "@/lib/transaccion-pedidos";
import type { ResumenPedidosLive } from "./resumen-pedidos-types";

const calendarioLima = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" });
const esPagado = "p.estado = 'Pagado' AND p.regalo = 0";

export async function obtenerResumenPedidosLive(usuario: string | null, sala: string | null, ahora = new Date()): Promise<ResumenPedidosLive> {
  if (!usuario || !/^[a-z0-9._]{2,24}$/.test(usuario) || !sala || !/^[1-9]\d{0,19}$/.test(sala)) {
    throw new ErrorPedido("El usuario o la sala del live no es válido.");
  }
  const dia = calendarioLima.format(ahora);
  const inicio = Date.parse(`${dia}T00:00:00-05:00`) / 1000;
  const parametros = [usuario, sala, inicio, inicio + 86400];
  const filtro = "p.live = ? AND p.live_sala_id = ? AND p.creado_en >= FROM_UNIXTIME(?) AND p.creado_en < FROM_UNIXTIME(?)";

  return transaccionPedidos(async (conexion) => {
    const [[totales]] = await conexion.execute<RowDataPacket[]>(
      `SELECT COUNT(*) AS registrados, COUNT(CASE WHEN ${esPagado} THEN 1 END) AS pagados
       FROM pedidos p WHERE ${filtro}`, parametros,
    );
    const [[primero]] = await conexion.execute<RowDataPacket[]>(
      `SELECT CAST(c.id AS CHAR) AS id, c.nombre, c.foto_ruta IS NOT NULL AS tieneFoto,
              COUNT(*) AS pedidos, SUM(p.total) AS total
       FROM pedidos p INNER JOIN clientes c ON c.id = p.cliente_id
       WHERE ${filtro} AND ${esPagado}
       GROUP BY c.id, c.nombre, c.foto_ruta
       ORDER BY pedidos DESC, total DESC, c.id ASC LIMIT 1`, parametros,
    );
    const registrados = Number(totales.registrados);
    const pagados = Number(totales.pagados);
    return {
      registrados, pagados,
      conversion: registrados ? pagados / registrados : null,
      comprador: primero ? {
        id: primero.id, nombre: primero.nombre, tieneFoto: Boolean(primero.tieneFoto),
        pedidos: Number(primero.pedidos), total: Number(primero.total),
      } : null,
    };
  }, true);
}
