import type { NextRequest } from "next/server";
import { requireKimentsAdmin, requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import { ErrorPedido, esId } from "@/lib/datos-pedido";
import {
  cambiarSerie, consultarComprobantes, datosFacturacion, descargarArchivo, encolarComprobante,
  esComprobanteId, guardarDatosFacturacion, historialEmision, interpretarDatosFacturacion, listarSeries, obtenerComprobante,
  reintentarPreparacionComprobante, revisarResultadoEmision,
} from "@/lib/facturacion";
import { numeroComprobante } from "@/lib/facturacion-types";
import { ambienteFacturacion } from "@/lib/facturacion-ambiente";
import { responderDatos, responderError } from "../pedidos/_respuesta";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const series = params.has("series");
  const auth = await (series ? requireKimentsAdmin(request) : requireLiquidacionesAccess(request));
  if (!auth.ok) return auth.response;
  try {
    if (series) return responderDatos({ series: await listarSeries(), ambiente: ambienteFacturacion() });
    const cliente = params.get("cliente");
    if (cliente !== null) {
      if (!esId(cliente)) throw new ErrorPedido("Cliente inválido.");
      return responderDatos({ datos: await datosFacturacion(cliente) });
    }
    const id = params.get("comprobante");
    if (id !== null && !esComprobanteId(id)) throw new ErrorPedido("Comprobante inválido.");
    const archivo = params.get("archivo");
    if (archivo !== null) {
      if (!id || (archivo !== "xml" && archivo !== "cdr" && archivo !== "pdf" && archivo !== "ticket")) {
        throw new ErrorPedido("Archivo inválido.");
      }
      const resultado = await descargarArchivo(id, archivo);
      if (!resultado?.archivo) throw new ErrorPedido("El archivo todavía no está disponible.", 404);
      const nombre = numeroComprobante(resultado.serie, resultado.correlativo);
      const extensiones = { xml: ".xml", cdr: ".zip", pdf: ".pdf", ticket: "-ticket.pdf" };
      const mime = { xml: "application/xml", cdr: "application/zip", pdf: "application/pdf", ticket: "application/pdf" };
      return new Response(new Uint8Array(resultado.archivo), {
        headers: {
          "Content-Type": mime[archivo],
          "Content-Disposition": `attachment; filename="${nombre}${extensiones[archivo]}"`,
          "Cache-Control": "private, no-store",
        },
      });
    }
    if (id) return responderDatos({
      comprobantes: [await obtenerComprobante(id)], ambiente: ambienteFacturacion(), historial: await historialEmision(id),
    });
    return responderDatos({ comprobantes: await consultarComprobantes(), ambiente: ambienteFacturacion() });
  } catch (error) {
    return responderError(error, "No se pudo consultar facturación.");
  }
}

export async function PUT(request: NextRequest) {
  const series = request.nextUrl.searchParams.has("series");
  const auth = await (series ? requireKimentsAdmin(request) : requireLiquidacionesAccess(request));
  if (!auth.ok) return auth.response;
  try {
    const body = await request.json().catch(() => null);
    if (series) {
      await cambiarSerie(body?.tipo, body?.activa);
      return responderDatos({ series: await listarSeries() });
    }
    const cliente = request.nextUrl.searchParams.get("cliente");
    if (!esId(cliente)) throw new ErrorPedido("Cliente inválido.");
    const datos = interpretarDatosFacturacion(body);
    await guardarDatosFacturacion(cliente, datos);
    return responderDatos({ datos });
  } catch (error) {
    return responderError(error, "No se pudieron guardar los datos.");
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;
  try {
    const body = await request.json().catch(() => null);
    if (body?.ambiente !== ambienteFacturacion()) {
      throw new ErrorPedido("Cambió el ambiente de facturación. Recarga la página y revisa el ambiente antes de emitir.", 409);
    }
    if (body?.accion !== undefined) {
      const id = body.comprobante;
      if (typeof id !== "string" || !esComprobanteId(id)) throw new ErrorPedido("Comprobante inválido.");
      if (body.accion === "reintentar") {
        return responderDatos({ comprobante: await reintentarPreparacionComprobante(id) });
      }
      if (body.accion !== "consultar") throw new ErrorPedido("Acción de facturación inválida.");
      const comprobante = await obtenerComprobante(id);
      if (["ENVIANDO", "POR_VERIFICAR"].includes(comprobante.estado)) {
        await revisarResultadoEmision(id);
        return responderDatos({ comprobante: await obtenerComprobante(id) });
      }
      return responderDatos({ comprobante });
    }
    const comprobante = await encolarComprobante(body, auth.user.idUsuario);
    return responderDatos({ comprobante }, ["PENDIENTE_ENVIO", "PENDIENTE"].includes(comprobante.estado) ? 202 : 200);
  } catch (error) {
    return responderError(error, "No se pudo emitir el comprobante.");
  }
}
