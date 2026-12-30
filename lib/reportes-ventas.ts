import type { RowDataPacket } from "mysql2/promise";
import { listarResumenesCobro } from "@/lib/cobros";
import { diaCreacion, diaPago, validarRango } from "@/lib/dashboard-ventas";
import { ErrorPedido } from "@/lib/datos-pedido";
import type { EstadoPedido } from "@/lib/pedidos-types";
import type { RangoReporteVentas, ReporteVentas } from "@/lib/reportes-types";
import { transaccionPedidos } from "@/lib/transaccion-pedidos";

type PedidoReporte = RowDataPacket & {
  fechaRegistro: string;
  fechaPago: string | null;
  estado: EstadoPedido;
  regalo: number;
  centimos: string;
  codigo: string;
  conjunto: string;
  live: string | null;
  clienteId: string | null;
  cliente: string | null;
  grupoId: string | null;
  estadoEnvio: string | null;
};

type DatosDia = { centimos: number; pagados: number; pedidos: number; porCobrar: number };
type Ranking = { nombre: string; pedidos: number; centimos: number };

function aumentarRanking<T extends Ranking>(mapa: Map<string, T>, clave: string, inicial: T, centimos: number) {
  const anterior = mapa.get(clave) ?? inicial;
  anterior.pedidos += 1;
  anterior.centimos += centimos;
  mapa.set(clave, anterior);
  return anterior;
}

function mejores<T extends Ranking>(mapa: Map<string, T>) {
  return [...mapa.values()].sort((a, b) =>
    b.pedidos - a.pedidos || b.centimos - a.centimos || a.nombre.localeCompare(b.nombre, "es"),
  ).slice(0, 5).map(({ centimos, ...fila }) => ({ ...fila, importe: centimos / 100 }));
}

export async function obtenerReporteVentas(rango: RangoReporteVentas): Promise<ReporteVentas> {
  validarRango(rango);
  const { desde, hasta, usuarioId } = rango;
  if (usuarioId !== undefined) {
    const numeroUsuario = Number(usuarioId);
    if (
      !/^[1-9]\d{0,9}$/.test(usuarioId) ||
      !Number.isSafeInteger(numeroUsuario) ||
      numeroUsuario > 4294967295
    ) {
      throw new ErrorPedido("Selecciona un usuario válido.");
    }
  }
  const filtroAutor = usuarioId === undefined ? "" : " AND p.creado_por = ?";
  const parametros: (string | number)[] = [desde, hasta, desde, hasta];
  if (usuarioId !== undefined) parametros.push(Number(usuarioId));
  const { pedidos, saldos } = await transaccionPedidos(async (conexion) => {
    const [pedidos] = await conexion.execute<PedidoReporte[]>(`
      SELECT DATE_FORMAT(p.registro, '%Y-%m-%d') AS fechaRegistro,
        DATE_FORMAT(p.pago, '%Y-%m-%d') AS fechaPago,
        p.estado, p.regalo, p.total * 100 AS centimos, p.codigo, p.conjunto, p.live,
        CAST(p.cliente_id AS CHAR) AS clienteId, COALESCE(c.nombre, p.nombre_cliente) AS cliente,
        CAST(p.grupo_cobro_id AS CHAR) AS grupoId, e.estado AS estadoEnvio
      FROM (
        SELECT id, estado, regalo, total, codigo, conjunto, live, cliente_id, nombre_cliente, grupo_cobro_id, creado_por,
          ${diaCreacion} AS registro, ${diaPago} AS pago
        FROM pedidos
      ) p
      LEFT JOIN clientes c ON c.id = p.cliente_id
      LEFT JOIN envios e ON e.pedido_id = p.id
      WHERE (p.registro BETWEEN ? AND ? OR (p.estado = 'Pagado' AND p.pago BETWEEN ? AND ?))${filtroAutor}
    `, parametros);
    const tieneGruposPendientes = pedidos.some((pedido) => pedido.estado === "Pendiente" && pedido.grupoId);
    return { pedidos, saldos: tieneGruposPendientes ? await listarResumenesCobro(conexion) : [] };
  }, true);

  const estados = { Pendiente: 0, Pagado: 0, Anulado: 0 };
  const porDia = new Map<string, DatosDia>();
  const porLive = new Map<string, number>();
  const gruposPendientes = new Map<string, string>();
  const usuarios = new Map<string, Ranking & { id: string }>();
  const codigos = new Map<string, Ranking & { conjunto: string }>();
  const conjuntos = new Map<string, Ranking>();
  let regalos = 0;
  let programados = 0;
  let entregados = 0;
  let ingresos = 0;
  let pedidosPagados = 0;
  let saldoPendiente = 0;

  function datosDia(fecha: string) {
    const datos = porDia.get(fecha) ?? { centimos: 0, pagados: 0, pedidos: 0, porCobrar: 0 };
    porDia.set(fecha, datos);
    return datos;
  }

  for (const pedido of pedidos) {
    const centimos = Number(pedido.centimos);
    if (pedido.estado === "Pagado" && pedido.fechaPago && pedido.fechaPago >= desde && pedido.fechaPago <= hasta && centimos > 0) {
      ingresos += centimos;
      pedidosPagados += 1;
      const dia = datosDia(pedido.fechaPago);
      dia.centimos += centimos;
      dia.pagados += 1;
      const live = pedido.live?.trim().replace(/^@/, "");
      const etiqueta = live ? "@" + live : "Sin live";
      porLive.set(etiqueta, (porLive.get(etiqueta) ?? 0) + centimos);
    }

    if (pedido.fechaRegistro < desde || pedido.fechaRegistro > hasta) continue;
    estados[pedido.estado] += 1;
    const dia = datosDia(pedido.fechaRegistro);
    dia.pedidos += 1;
    if (pedido.estado === "Anulado") continue;
    if (pedido.regalo) regalos += 1;
    if (pedido.estado === "Pagado" && pedido.estadoEnvio && pedido.estadoEnvio !== "Por programar") {
      programados += 1;
      if (pedido.estadoEnvio === "Entregado") entregados += 1;
    }
    if (pedido.estado === "Pendiente") {
      if (pedido.grupoId) {
        const fecha = gruposPendientes.get(pedido.grupoId);
        if (!fecha || pedido.fechaRegistro < fecha) gruposPendientes.set(pedido.grupoId, pedido.fechaRegistro);
      } else {
        saldoPendiente += centimos;
        dia.porCobrar += centimos;
      }
    }

    if (pedido.clienteId) {
      aumentarRanking(usuarios, pedido.clienteId, {
        id: pedido.clienteId, nombre: pedido.cliente?.trim() || "Cliente #" + pedido.clienteId, pedidos: 0, centimos: 0,
      }, centimos);
    }
    const conjunto = pedido.conjunto.trim() || "Sin conjunto";
    const filaCodigo = aumentarRanking(codigos, pedido.codigo, {
      nombre: pedido.codigo, conjunto, pedidos: 0, centimos: 0,
    }, centimos);
    if (filaCodigo.conjunto !== conjunto) filaCodigo.conjunto = "Varios conjuntos";
    aumentarRanking(conjuntos, conjunto, { nombre: conjunto, pedidos: 0, centimos: 0 }, centimos);
  }

  for (const saldo of saldos) {
    const fecha = gruposPendientes.get(saldo.id);
    if (!fecha) continue;
    saldoPendiente += saldo.porCobrar;
    datosDia(fecha).porCobrar += saldo.porCobrar;
  }

  const inicio = new Date(desde + "T00:00:00Z");
  const fin = new Date(hasta + "T00:00:00Z");
  const cantidadDias = (fin.getTime() - inicio.getTime()) / 86_400_000 + 1;
  const fechas = cantidadDias > 90 ? [...porDia.keys()].sort() : Array.from({ length: cantidadDias }, (_, i) =>
    new Date(inicio.getTime() + i * 86_400_000).toISOString().slice(0, 10),
  );
  return {
    ...rango,
    ingresos: ingresos / 100,
    pedidosPagados,
    ticketPromedio: pedidosPagados ? ingresos / pedidosPagados / 100 : 0,
    saldoPendiente: saldoPendiente / 100,
    estados,
    usuariosTikTok: usuarios.size,
    codigosUnicos: codigos.size,
    regalos,
    vigentes: estados.Pagado + estados.Pendiente,
    pagadosDelPeriodo: estados.Pagado,
    programados,
    entregados,
    dias: fechas.map((fecha) => {
      const dia = porDia.get(fecha);
      return {
        fecha, importe: (dia?.centimos ?? 0) / 100, pedidos: dia?.pedidos ?? 0,
        ticket: dia?.pagados ? dia.centimos / dia.pagados / 100 : 0,
        porCobrar: (dia?.porCobrar ?? 0) / 100,
      };
    }),
    ventasPorLive: [...porLive].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es"))
      .map(([nombre, centimos]) => ({ nombre, importe: centimos / 100 })),
    usuarios: mejores(usuarios),
    codigos: mejores(codigos),
    conjuntos: mejores(conjuntos),
  };
}
