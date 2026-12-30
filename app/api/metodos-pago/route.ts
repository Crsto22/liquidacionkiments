import type { NextRequest } from "next/server";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import { esRolAdministrador } from "@/lib/auth/roles";
import { guardarMetodoPago, listarMetodosPago } from "@/lib/metodos-pago";
import { responderDatos, responderError } from "../pedidos/_respuesta";

function accesoRestringido() {
  return responderDatos({ message: "Solo los administradores pueden gestionar métodos de pago." }, 403);
}

export async function GET(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;
  if (!esRolAdministrador(auth.user.rol)) return accesoRestringido();
  try {
    return responderDatos({ metodos: await listarMetodosPago() });
  } catch (error) {
    return responderError(error, "No se pudieron cargar los métodos.");
  }
}

async function guardar(request: NextRequest, editar: boolean) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;
  if (!esRolAdministrador(auth.user.rol)) return accesoRestringido();
  try {
    const body = await request.json().catch(() => null);
    return responderDatos({ metodos: await guardarMetodoPago(body, editar) }, editar ? 200 : 201);
  } catch (error) {
    return responderError(error, "No se pudo guardar el método.");
  }
}

export const POST = (request: NextRequest) => guardar(request, false);
export const PATCH = (request: NextRequest) => guardar(request, true);
