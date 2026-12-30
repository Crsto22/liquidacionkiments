export type FiltrosDashboardVentas = {
  desde?: string;
  hasta?: string;
  usuarioId?: string;
};

export type ResumenDashboardVentas = {
  alcance: "equipo" | "personal" | "usuario";
  ventasTotales: number;
  pedidos: number;
  pendientes: number;
  pagados: number;
  meses: { mes: string; importe: number }[];
  categorias: { nombre: string; importe: number }[];
  evolucion: { date: string; parts: number[] }[];
  tendencias: { fecha: string; ventas: number; pedidos: number; pendientes: number; pagados: number }[];
};
