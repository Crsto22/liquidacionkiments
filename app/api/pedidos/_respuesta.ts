import { NextResponse } from "next/server";
import { ErrorPedido } from "@/lib/pedidos";

export function responderDatos(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function responderError(error: unknown, mensaje: string) {
  if (error instanceof ErrorPedido) {
    return responderDatos({ message: error.message }, error.status);
  }
  console.error(mensaje, error instanceof Error ? error.name : "Error");
  return responderDatos({ message: mensaje }, 500);
}
