import type { NextRequest } from "next/server";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import { obtenerResumenDashboard } from "@/lib/dashboard-ventas";
import { responderDatos, responderError } from "../../pedidos/_respuesta";

export async function GET(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;

  try {
    const parametros = request.nextUrl.searchParams;
    return responderDatos(await obtenerResumenDashboard(auth.user, {
      desde: parametros.get("desde") ?? undefined,
      hasta: parametros.get("hasta") ?? undefined,
      usuarioId: parametros.get("usuarioId") ?? undefined,
    }));
  } catch (error) {
    return responderError(error, "No se pudo cargar el resumen de ventas.");
  }
}
