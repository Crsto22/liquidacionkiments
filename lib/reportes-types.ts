import type { EstadoPedido } from "@/lib/pedidos-types";

export type RangoReporteVentas = { desde: string; hasta: string; usuarioId?: string };

type ConteoReporte = { nombre: string; pedidos: number; importe: number };

export type ReporteVentas = RangoReporteVentas & {
  ingresos: number;
  pedidosPagados: number;
  ticketPromedio: number;
  saldoPendiente: number;
  estados: Record<EstadoPedido, number>;
  usuariosTikTok: number;
  codigosUnicos: number;
  regalos: number;
  vigentes: number;
  pagadosDelPeriodo: number;
  programados: number;
  entregados: number;
  dias: { fecha: string; importe: number; pedidos: number; ticket: number; porCobrar: number }[];
  ventasPorLive: { nombre: string; importe: number }[];
  usuarios: (ConteoReporte & { id: string })[];
  codigos: (ConteoReporte & { conjunto: string })[];
  conjuntos: ConteoReporte[];
};

const fechaLima = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" });

export function periodoInicialReporte(): RangoReporteVentas {
  const hasta = fechaLima.format(new Date());
  const inicio = new Date(hasta + "T00:00:00Z");
  inicio.setUTCDate(inicio.getUTCDate() - 29);
  return { desde: inicio.toISOString().slice(0, 10), hasta };
}
