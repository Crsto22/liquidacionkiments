import type { NextRequest } from "next/server";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import { obtenerResumenPedidosLive } from "@/lib/live/resumen-pedidos";
import { responderDatos, responderError } from "../../pedidos/_respuesta";

export async function GET(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;
  try {
    const params = request.nextUrl.searchParams;
    return responderDatos(await obtenerResumenPedidosLive(params.get("usuario"), params.get("sala")));
  } catch (error) {
    return responderError(error, "No se pudieron cargar los pedidos del live.");
  }
}
