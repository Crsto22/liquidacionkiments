export type TipoComprobante = "BOLETA" | "FACTURA";
export type AmbienteFacturacion = "BETA" | "PRODUCCION";
export type ArchivoComprobante = "xml" | "cdr" | "pdf" | "ticket";
export type TipoBajaComprobante = "CANCELACION" | "CORRECCION";
export type BajaComprobante = {
  id: string;
  tipoBaja: TipoBajaComprobante;
  motivo: string;
  estado: string;
  lote: string | null;
  ticket: string | null;
  mensaje: string | null;
  tieneXml: boolean;
  tieneCdr: boolean;
  creadoEn: string;
};

export type EventoComprobante = { estado: string; fecha: string; mensaje: string | null };
export type ComprobantePedido = Pick<ComprobanteBeta, "id" | "tipo" | "serie" | "correlativo" | "estado" | "emision">;
export type VistaBajaComprobante = {
  ambiente: AmbienteFacturacion;
  numero: string;
  pedidos: Pick<LineaComprobante, "pedidoId" | "codigo" | "descripcion">[];
  impedimento: string | null;
};

export function etiquetaAmbienteFacturacion(ambiente: AmbienteFacturacion) {
  return ambiente === "BETA" ? "SUNAT BETA" : "SUNAT Producción";
}

export type DocumentoCliente = "SIN_DOC" | "DNI" | "RUC" | "CE";

export type DatosFacturacion = {
  documento: DocumentoCliente;
  numero: string;
  nombre: string;
  direccion: string;
};

export const consumidorFinal: DatosFacturacion = {
  documento: "SIN_DOC", numero: "-", nombre: "CONSUMIDOR FINAL", direccion: "",
};

export type LineaComprobante = {
  pedidoId: string;
  codigo: string;
  descripcion: string;
  importe: string;
};

export type ComprobanteBeta = {
  id: string;
  bajaPendiente?: boolean;
  tipo: TipoComprobante;
  serie: string;
  correlativo: number;
  estado: string;
  mensaje: string | null;
  total: string;
  emision: string;
  cliente: DatosFacturacion;
  lineas: LineaComprobante[];
  archivos: Record<ArchivoComprobante, boolean>;
};

export type SerieBeta = {
  tipo: TipoComprobante;
  serie: string;
  ultimo: number;
  activa: boolean;
};

export function numeroComprobante(serie: string, correlativo: number) {
  return `${serie}-${String(correlativo).padStart(8, "0")}`;
}
