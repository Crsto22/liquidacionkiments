import type { NextRequest } from "next/server";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import { consultarCobro, listarResumenesCobro } from "@/lib/cobros";
import { transaccionPedidos } from "@/lib/transaccion-pedidos";
import { fotosRecientesDeTikTok, guardarFotoCliente, urlsFotoTikTok } from "@/lib/clientes-foto";
import { consultarDetallePedido, crearPedido, interpretarRegistro, listarPedidos } from "@/lib/pedidos";
import { ErrorPedido, esId } from "@/lib/datos-pedido";
import { historialComprobantesPedido } from "@/lib/facturacion";
import { responderDatos, responderError } from "./_respuesta";

export async function GET(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;
  try {
    const id = request.nextUrl.searchParams.get("id");
    if (id !== null) {
      if (!esId(id)) throw new ErrorPedido("El pedido no es válido.");
      const detalle = await consultarDetallePedido(id);
      const { pedido } = detalle;
      const [cobro, comprobantes] = await Promise.all([
        pedido.grupoCobroId ? consultarCobro(pedido.grupoCobroId) : null,
        historialComprobantesPedido(id, pedido.comprobanteId),
      ]);
      return responderDatos({ ...detalle, cobro, comprobantes });
    }
    const datos = await transaccionPedidos(async (conexion) => ({
      pedidos: await listarPedidos(conexion),
      cobros: await listarResumenesCobro(conexion),
    }), true);
    return responderDatos(datos);
  } catch (error) {
    return responderError(error, "No se pudieron cargar los pedidos.");
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;
  try {
    const body = await request.json().catch(() => null);
    const registro = interpretarRegistro(body);
    const { pedido, repetido } = await crearPedido(registro, auth.user.idUsuario);
    if (pedido.clienteId && registro.tiktokId && !pedido.clienteTieneFoto) {
      try {
        const fotos = urlsFotoTikTok([...(registro.fotoUrls ?? []), ...fotosRecientesDeTikTok(registro.tiktokId)]);
        if (fotos.length) {
          pedido.clienteTieneFoto = await guardarFotoCliente(pedido.clienteId, registro.tiktokId, fotos);
        }
        if (!pedido.clienteTieneFoto) {
          console.warn("La foto del pedido de Live sigue pendiente.", {
            pedidoId: pedido.id,
            motivo: fotos.length ? "miniatura_no_disponible" : "sin_miniatura_de_tiktok",
          });
        }
      } catch (error) {
        console.warn("No se pudo guardar la foto del pedido de Live.", {
          pedidoId: pedido.id,
          tipo: error instanceof Error ? error.name : "Error",
        });
      }
    }
    return responderDatos({ pedido }, repetido ? 200 : 201);
  } catch (error) {
    return responderError(error, "No se pudo registrar el pedido.");
  }
}
