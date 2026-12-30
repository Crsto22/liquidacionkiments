import type { NextRequest } from "next/server";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import { consultarCobro, guardarCobro } from "@/lib/cobros";
import { responderDatos, responderError } from "../_respuesta";

export async function GET(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;
  try {
    return responderDatos({ cobro: await consultarCobro(request.nextUrl.searchParams.get("grupo")) });
  } catch (error) {
    return responderError(error, "No se pudo cargar el grupo de cobro.");
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;
  try {
    const body = await request.json().catch(() => null);
    return responderDatos({ cobro: await guardarCobro(body, auth.user.idUsuario) });
  } catch (error) {
    return responderError(error, "No se pudo guardar el movimiento.");
  }
}
