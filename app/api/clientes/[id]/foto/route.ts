import type { NextRequest } from "next/server";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import { leerFotoCliente } from "@/lib/clientes-foto";
import { responderDatos, responderError } from "../../../pedidos/_respuesta";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const foto = await leerFotoCliente(id, request.signal);
    if (!foto) return responderDatos({ message: "El cliente no tiene una foto disponible." }, 404);
    return new Response(foto.cuerpo, {
      headers: {
        "Content-Type": foto.tipo,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return responderError(error, "No se pudo cargar la foto del cliente.");
  }
}
