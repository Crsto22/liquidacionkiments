import type { CuentaRegistrada } from "@/lib/cuentas-cobro-types";
import type { DatosFacturacion } from "@/lib/facturacion-types";

export type EstadoPedido = "Pendiente" | "Pagado" | "Anulado";

export type MetodoPago = string;

export type PagoPedido = {
  metodo: MetodoPago;
  codigoOperacion: string;
  fechaOperacion: string;
  cuenta?: CuentaRegistrada;
};

export type RegistroPagoPedido = Omit<PagoPedido, "cuenta"> & { cuentaId: string };

export type Pedido = {
  id: string;
  numero: string;
  fecha: string;
  fechaISO: string;
  creadoEn?: string;
  codigo: string;
  conjunto: string;
  tipo?: string;
  color: string;
  talla: string;
  total: number;
  estado: EstadoPedido;
  live?: string;
  liveSalaId?: string;
  regalo: boolean;
  cliente?: string;
  clienteId?: string;
  clienteTieneFoto: boolean;
  comentarioId?: string;
  pago?: PagoPedido;
  grupoCobroId?: string;
  comprobanteId?: string;
  comprobanteDadoDeBaja?: boolean;
  bajaPendiente?: boolean;
};

export type RegistroPedido = {
  claveRegistro: string;
  codigo: string;
  conjunto: string;
  tipo?: string;
  color: string;
  talla: string;
  total: number;
  regalo: boolean;
  live?: string;
  liveSalaId?: string;
  cliente?: string;
  clienteId?: string;
  tiktokId?: string;
  comentarioId?: string;
  fotoUrl?: string;
  fotoUrls?: string[];
};

export type Cliente = {
  id: string;
  nombre: string;
  fotoRuta: string | null;
  facturacion?: DatosFacturacion | null;
  origen?: "LIVE" | "MANUAL";
  telefono?: string | null;
  correo?: string | null;
  codigos?: string[];
};
