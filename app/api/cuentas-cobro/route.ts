import type { NextRequest } from "next/server";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import { esRolAdministrador } from "@/lib/auth/roles";
import { guardarTitular, listarCuentasActivas, listarTitulares } from "@/lib/cuentas-cobro";
import { responderDatos, responderError } from "../pedidos/_respuesta";
import { listarMetodosPago } from "@/lib/metodos-pago";

function accesoRestringido() {
  return responderDatos({ message: "Solo los administradores pueden gestionar cuentas de cobro." }, 403);
}

export async function GET(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;

  try {
    if (request.nextUrl.searchParams.get("activas") === "1") {
      return responderDatos({ cuentas: await listarCuentasActivas() });
    }
    if (!esRolAdministrador(auth.user.rol)) return accesoRestringido();
    const [titulares, metodos] = await Promise.all([listarTitulares(), listarMetodosPago(true)]);
    return responderDatos({ titulares, metodos });
  } catch (error) {
    return responderError(error, "No se pudieron cargar las cuentas de cobro.");
  }
}

async function guardar(request: NextRequest, editar: boolean) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;
  if (!esRolAdministrador(auth.user.rol)) return accesoRestringido();

  try {
    const body = await request.json().catch(() => null);
    return responderDatos({ titular: await guardarTitular(body, editar) }, editar ? 200 : 201);
  } catch (error) {
    return responderError(error, "No se pudo guardar la cuenta de cobro.");
  }
}

export function POST(request: NextRequest) {
  return guardar(request, false);
}

export function PATCH(request: NextRequest) {
  return guardar(request, true);
}
