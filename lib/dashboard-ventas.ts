import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { esRolAdministrador } from "@/lib/auth/roles";
import type { AuthUser } from "@/lib/auth/types";
import type { FiltrosDashboardVentas, ResumenDashboardVentas } from "@/lib/dashboard-ventas-types";
import { ErrorPedido } from "@/lib/datos-pedido";
import { transaccionPedidos } from "@/lib/transaccion-pedidos";

type Conteo = RowDataPacket & { fecha: string; pedidos: number; pendientes: number };
type Venta = RowDataPacket & { fecha: string | null; categoria: string; centimos: string; cantidad: number };

const calendarioLima = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" });
const diasDeEvolucion = 180;
const mesesEnBarras = 6;

export const diaCreacion = "DATE(TIMESTAMPADD(SECOND, FLOOR(UNIX_TIMESTAMP(creado_en)), '1969-12-31 19:00:00'))";
export const diaPago = "COALESCE(DATE(TIMESTAMPADD(SECOND, FLOOR(UNIX_TIMESTAMP(cerrado_en)), '1969-12-31 19:00:00')), fecha_operacion)";

function validarFecha(valor: string | undefined) {
  if (!valor) return;
  const fecha = new Date(valor + "T00:00:00Z");
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(valor) || !Number.isFinite(fecha.getTime()) ||
    fecha.toISOString().slice(0, 10) !== valor) throw new ErrorPedido("Selecciona una fecha válida.");
}

export function validarRango({ desde, hasta }: FiltrosDashboardVentas) {
  validarFecha(desde);
  validarFecha(hasta);
  if (desde && hasta && desde > hasta) throw new ErrorPedido("La fecha inicial debe ser anterior o igual a la final.");
}

function condicionesFecha(columna: string, { desde, hasta }: FiltrosDashboardVentas) {
  return (desde ? " AND " + columna + " >= ?" : "") + (hasta ? " AND " + columna + " <= ?" : "");
}

function parametrosConsulta({ desde, hasta }: FiltrosDashboardVentas, autor?: number) {
  return [...(autor === undefined ? [] : [autor]), ...(desde ? [desde] : []), ...(hasta ? [hasta] : [])];
}

async function consultarVentasPagadas(conexion: PoolConnection, filtros: FiltrosDashboardVentas, autor?: number) {
  const filtroAutor = autor === undefined ? "" : " AND creado_por = ?";
  const [ventas] = await conexion.execute<Venta[]>(
    "SELECT DATE_FORMAT(" + diaPago + ", '%Y-%m-%d') AS fecha, " +
    "COALESCE(NULLIF(TRIM(tipo), ''), 'Sin categoría') AS categoria, COUNT(*) AS cantidad, SUM(total * 100) AS centimos " +
    "FROM pedidos WHERE estado = 'Pagado'" + filtroAutor + condicionesFecha(diaPago, filtros) + " GROUP BY fecha, categoria",
    parametrosConsulta(filtros, autor),
  );
  return ventas;
}

export async function obtenerResumenDashboard(
  usuario: Pick<AuthUser, "idUsuario" | "rol">,
  filtros: FiltrosDashboardVentas = {},
): Promise<ResumenDashboardVentas> {
  if (!Number.isSafeInteger(usuario.idUsuario) || usuario.idUsuario <= 0) {
    throw new ErrorPedido("No se pudo identificar al usuario.", 401);
  }
  const { desde, hasta } = filtros;
  validarRango(filtros);

  const esAdministrador = esRolAdministrador(usuario.rol);
  const usuarioSeleccionado = esAdministrador && filtros.usuarioId ? Number(filtros.usuarioId) : undefined;
  if (usuarioSeleccionado !== undefined &&
    (!/^[1-9]\d{0,9}$/.test(filtros.usuarioId ?? "") || usuarioSeleccionado > 4294967295)) {
    throw new ErrorPedido("Selecciona un usuario válido.");
  }
  const autor = esAdministrador ? usuarioSeleccionado : usuario.idUsuario;
  const filtroAutor = autor === undefined ? "" : " AND creado_por = ?";

  const { conteos, ventas } = await transaccionPedidos(async (conexion) => {
    const [conteos] = await conexion.execute<Conteo[]>(
      "SELECT DATE_FORMAT(" + diaCreacion + ", '%Y-%m-%d') AS fecha, " +
        "COUNT(*) AS pedidos, SUM(estado = 'Pendiente') AS pendientes FROM pedidos WHERE 1 = 1" +
        filtroAutor + condicionesFecha(diaCreacion, filtros) + " GROUP BY fecha",
      parametrosConsulta(filtros, autor),
    );
    const ventas = await consultarVentasPagadas(conexion, filtros, autor);
    return { conteos, ventas };
  }, true);

  const categorias = new Map<string, number>();
  const montosPorMes = new Map<string, number>();
  const montosPorDia = new Map<string, Map<string, number>>();
  const pagadosPorDia = new Map<string, number>();
  let total = 0;
  let pagados = 0;
  for (const venta of ventas) {
    const cantidad = Number(venta.cantidad);
    pagados += cantidad;
    if (venta.fecha) pagadosPorDia.set(venta.fecha, (pagadosPorDia.get(venta.fecha) ?? 0) + cantidad);
    const centimos = Number(venta.centimos);
    if (centimos === 0) continue;
    total += centimos;
    categorias.set(venta.categoria, (categorias.get(venta.categoria) ?? 0) + centimos);
    if (venta.fecha) {
      const mes = venta.fecha.slice(0, 7);
      montosPorMes.set(mes, (montosPorMes.get(mes) ?? 0) + centimos);
      let montos = montosPorDia.get(venta.fecha);
      if (!montos) {
        montos = new Map();
        montosPorDia.set(venta.fecha, montos);
      }
      montos.set(venta.categoria, centimos);
    }
  }

  const ordenCategorias = [...categorias].sort((a, b) =>
    b[1] - a[1] || a[0].localeCompare(b[0], "es"));
  const fin = new Date((hasta || calendarioLima.format(new Date())) + "T00:00:00Z");
  const inicio = desde ? new Date(desde + "T00:00:00Z") : undefined;
  const totalDias = inicio ? Math.max(0, Math.floor((fin.getTime() - inicio.getTime()) / 86400000) + 1) : diasDeEvolucion;
  const cantidadDias = Math.min(diasDeEvolucion, totalDias);
  const mesesConVentas = [...montosPorMes.keys()].sort();
  const primerMesFiltrado = hasta && mesesConVentas[0];
  const inicioMes = inicio ?? (primerMesFiltrado
    ? new Date(primerMesFiltrado + "-01T00:00:00Z")
    : new Date(Date.UTC(fin.getUTCFullYear(), fin.getUTCMonth() - mesesEnBarras + 1, 1)));
  const totalMeses = (fin.getUTCFullYear() - inicioMes.getUTCFullYear()) * 12 + fin.getUTCMonth() - inicioMes.getUTCMonth() + 1;
  const clavesMes = totalMeses > 24 ? mesesConVentas : Array.from({ length: Math.max(0, totalMeses) }, (_, i) => {
    const mes = new Date(Date.UTC(inicioMes.getUTCFullYear(), inicioMes.getUTCMonth() + i, 1));
    return mes.toISOString().slice(0, 7);
  });
  const meses = clavesMes.map((mes) => ({ mes, importe: (montosPorMes.get(mes) ?? 0) / 100 }));
  const evolucion = Array.from({ length: cantidadDias }, (_, i) => {
    const fecha = new Date(fin);
    fecha.setUTCDate(fin.getUTCDate() - cantidadDias + 1 + i);
    const date = fecha.toISOString().slice(0, 10);
    const montos = montosPorDia.get(date);
    return { date, parts: ordenCategorias.map(([categoria]) => (montos?.get(categoria) ?? 0) / 100) };
  });
  const pedidosPorDia = new Map(conteos.map((conteo) => [conteo.fecha, conteo]));
  const tendencias = evolucion.slice(-8).map(({ date }) => {
    const conteo = pedidosPorDia.get(date);
    const nombresYMontos = montosPorDia.get(date);
    const centimos = nombresYMontos ? [...nombresYMontos.values()].reduce((suma, monto) => suma + monto, 0) : 0;
    return {
      fecha: date,
      ventas: centimos / 100,
      pedidos: Number(conteo?.pedidos ?? 0),
      pendientes: Number(conteo?.pendientes ?? 0),
      pagados: pagadosPorDia.get(date) ?? 0,
    };
  });
  return {
    alcance: !esAdministrador ? "personal" : usuarioSeleccionado === undefined ? "equipo" : "usuario",
    ventasTotales: total / 100,
    pedidos: conteos.reduce((suma, conteo) => suma + Number(conteo.pedidos), 0),
    pendientes: conteos.reduce((suma, conteo) => suma + Number(conteo.pendientes), 0),
    pagados,
    meses,
    categorias: ordenCategorias.map(([nombre, centimos]) => ({ nombre, importe: centimos / 100 })),
    evolucion,
    tendencias,
  };
}
