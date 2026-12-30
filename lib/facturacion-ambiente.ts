import type { AmbienteFacturacion } from "@/lib/facturacion-types";

export function ambienteFacturacion(): AmbienteFacturacion {
  const configurado = process.env.LIQUIDACIONES_FACTURACION_AMBIENTE?.trim().toUpperCase();
  if (!configurado || configurado === "BETA") return "BETA";
  if (configurado === "PRODUCCION") return "PRODUCCION";
  throw new Error("Ambiente de facturación inválido.");
}

export function tablasFacturacion(ambiente = ambienteFacturacion()) {
  return ambiente === "BETA" ? {
    series: "series_facturacion_beta",
    comprobantes: "comprobantes_beta",
    pedidos: "comprobante_beta_pedidos",
  } : {
    series: "series_facturacion_produccion",
    comprobantes: "comprobantes_produccion",
    pedidos: "comprobante_produccion_pedidos",
  };
}

export function bajaPendienteSql(comprobante: string, ambiente = ambienteFacturacion()) {
  return `EXISTS (SELECT 1 FROM bajas_comprobantes b WHERE b.ambiente='${ambiente}'
    AND b.comprobante_id=${comprobante} AND b.estado NOT IN ('ACEPTADO','OBSERVADO','RECHAZADO','NO_ELEGIBLE'))`;
}
