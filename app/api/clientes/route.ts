import type { NextRequest } from "next/server";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import { listarClientes } from "@/lib/pedidos";
import { crearClienteManual } from "@/lib/clientes-liquidaciones";
import { responderDatos, responderError } from "../pedidos/_respuesta";

export async function GET(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;
  const codigo = request.nextUrl.searchParams.get("codigo");
  if (codigo !== null && !/^\d{4}$/.test(codigo)) {
    return responderDatos({ message: "El código debe tener cuatro dígitos." }, 400);
  }

  try {
    const clientes = await listarClientes(codigo ?? undefined);
    return responderDatos({ clientes: codigo
      ? clientes.map(({ id, nombre, fotoRuta }) => ({ id, nombre, fotoRuta })) : clientes });
  } catch (error) {
    return responderError(error, "No se pudieron cargar los clientes.");
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;
  try {
    const body = await request.json().catch(() => null);
    return responderDatos({ cliente: await crearClienteManual(body) }, 201);
  } catch (error) {
    return responderError(error, "No se pudo registrar el cliente.");
  }
}
