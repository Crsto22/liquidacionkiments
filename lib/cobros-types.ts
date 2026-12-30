import type { CuentaRegistrada } from "@/lib/cuentas-cobro-types";
import type { EstadoPedido, MetodoPago } from "@/lib/pedidos-types";

export type ResumenCobro = {
  id: string;
  total: number;
  abonado: number;
  devuelto: number;
  recibido: number;
  porCobrar: number;
  aFavor: number;
};

export type PrendaCobro = {
  id: string;
  codigo: string;
  conjunto: string;
  estado: EstadoPedido;
  monto: number;
};

export type MovimientoCobro = {
  id: string;
  tipo: "Abono" | "Devolucion" | "Reversion";
  monto: number;
  metodo: MetodoPago | null;
  cuenta: CuentaRegistrada | null;
  referencia: string | null;
  fecha: string | null;
  origen: string | null;
  registradoPor: number;
  registradoEn: string;
};

export type DetalleCobro = ResumenCobro & {
  clienteId: string | null;
  prendas: PrendaCobro[];
  movimientos: MovimientoCobro[];
};
