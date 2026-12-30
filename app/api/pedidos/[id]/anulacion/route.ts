import type { NextRequest } from "next/server";
import { requireLiquidacionesAccess } from "@/lib/auth/server-admin";
import { cerrarPedido } from "@/lib/pedidos";
import { responderDatos, responderError } from "../../_respuesta";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireLiquidacionesAccess(request);
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    const pedido = await cerrarPedido(id, "Anulado", auth.user.idUsuario, null);
    return responderDatos({ pedido });
  } catch (error) {
    return responderError(error, "No se pudo anular el pedido.");
  }
}
