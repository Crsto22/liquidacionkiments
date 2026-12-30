import type { NextRequest } from "next/server";
import { esRolAdministrador } from "@/lib/auth/roles";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import { obtenerReporteVentas } from "@/lib/reportes-ventas";
import { periodoInicialReporte } from "@/lib/reportes-types";
import { responderDatos, responderError } from "../../pedidos/_respuesta";

export async function GET(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;
  if (!esRolAdministrador(auth.user.rol)) {
    return responderDatos({ message: "Reportes está reservado al rol Administrador." }, 403);
  }

  const params = request.nextUrl.searchParams;
  const desde = params.get("desde");
  const hasta = params.get("hasta");
  const usuarioId = params.get("usuarioId") || undefined;
  if ((desde === null) !== (hasta === null) || desde === "" || hasta === "") {
    return responderDatos({ message: "Selecciona la fecha inicial y la fecha final." }, 400);
  }

  try {
    const rango =
      desde !== null && hasta !== null
        ? { desde, hasta, usuarioId }
        : { ...periodoInicialReporte(), usuarioId };
    return responderDatos(await obtenerReporteVentas(rango));
  } catch (error) {
    return responderError(error, "No se pudo cargar el reporte de ventas.");
  }
}
