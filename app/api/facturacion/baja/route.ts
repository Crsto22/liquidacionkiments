import type { NextRequest } from "next/server";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import { archivoBaja, consultarBajaRegistrada, encolarBaja, listarBajas, puedeSolicitarBaja, vistaBaja } from "@/lib/bajas-comprobantes";
import { ErrorPedido } from "@/lib/datos-pedido";
import { ambienteFacturacion } from "@/lib/facturacion-ambiente";
import { esComprobanteId, obtenerComprobante } from "@/lib/facturacion";
import { responderDatos, responderError } from "../../pedidos/_respuesta";

function obtenerId(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("comprobante") ?? "";
  if (!esComprobanteId(id)) throw new ErrorPedido("El comprobante no es válido.");
  return id;
}

export async function GET(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;
  try {
    const comprobante = obtenerId(request);
    const params = request.nextUrl.searchParams;
    const tipo = params.get("archivo");
    if (params.has("vista") && !tipo) {
      return responderDatos(await vistaBaja(comprobante, puedeSolicitarBaja(auth.user.rol)));
    }
    if (!tipo) {
      const bajas = await listarBajas(comprobante);
      const actualizado = bajas.some((baja) => ["ACEPTADO", "OBSERVADO"].includes(baja.estado))
        ? await obtenerComprobante(comprobante) : null;
      return responderDatos({ bajas, puedeSolicitar: puedeSolicitarBaja(auth.user.rol), comprobante: actualizado });
    }
    const baja = params.get("baja") ?? "";
    if (!esComprobanteId(baja) || (tipo !== "xml" && tipo !== "cdr")) throw new ErrorPedido("Archivo inválido.");
    const resultado = await archivoBaja(comprobante, baja, tipo);
    if (!resultado?.archivo) throw new ErrorPedido("El archivo de la baja todavía no está disponible.", 404);
    const lote = typeof resultado.lote === "string" && /^(RA|RC)-[0-9-]+$/.test(resultado.lote) ? resultado.lote : "baja";
    return new Response(new Uint8Array(resultado.archivo), {
      headers: {
        "Content-Type": tipo === "xml" ? "application/xml" : "application/zip",
        "Content-Disposition": `attachment; filename="${tipo === "cdr" ? `R-${lote}.zip` : `${lote}.xml`}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return responderError(error, "No se pudo consultar la baja.");
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;
  try {
    if (!puedeSolicitarBaja(auth.user.rol)) throw new ErrorPedido("No tienes permiso para tramitar bajas.", 403);
    const body = await request.json().catch(() => null);
    if (body?.ambiente !== ambienteFacturacion()) throw new ErrorPedido("Recarga la página y verifica el ambiente.", 409);
    const id = obtenerId(request);
    if (body?.accion === "solicitar") {
      return responderDatos(await encolarBaja(id, body.motivo, auth.user.idUsuario, body.tipoBaja, body.pedidosConfirmados), 202);
    }
    if (body?.accion === "consultar") {
      return responderDatos(await consultarBajaRegistrada(id, body.baja));
    }
    throw new ErrorPedido("La acción de baja no es válida.");
  } catch (error) {
    return responderError(error, "No se pudo tramitar la baja.");
  }
}
