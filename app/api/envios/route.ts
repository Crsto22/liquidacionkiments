import type { NextRequest } from "next/server";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import { ErrorPedido } from "@/lib/datos-pedido";
import { cambiarEstadoEnvio, importarEnviosLocales, listarEnvios, listarHistorialEnvio, programarEnvios, quitarProgramacion } from "@/lib/envios";
import { responderDatos, responderError } from "../pedidos/_respuesta";

export async function GET(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;

  try {
    const pedidoId = request.nextUrl.searchParams.get("pedidoId");
    if (pedidoId !== null) return responderDatos({ historial: await listarHistorialEnvio(pedidoId) });
    return responderDatos({ envios: await listarEnvios() });
  } catch (error) {
    return responderError(error, "No se pudieron cargar los envíos.");
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    switch (body?.accion) {
      case "programar": await programarEnvios(body, auth.user); break;
      case "estado": await cambiarEstadoEnvio(body); break;
      case "quitar": await quitarProgramacion(body, auth.user); break;
      case "importar":
        await importarEnviosLocales(body.envios);
        return responderDatos({ importado: true });
      default: throw new ErrorPedido("La acción de envío no es válida.");
    }
    return responderDatos({ envios: await listarEnvios() });
  } catch (error) {
    return responderError(error, "No se pudo guardar el envío.");
  }
}
